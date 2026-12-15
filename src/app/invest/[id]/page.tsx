import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { notFound, redirect } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { InvestPanel } from "@/components/invest/InvestPanel";
import { formatInr } from "@/lib/utils";

export const metadata = { title: "Invest Virtually", robots: { index: false, follow: false } };

export default async function InvestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const project = await prisma.project.findFirst({
    where: { OR: [{ slug: id }, { id }], status: "APPROVED" },
  });
  if (!project) notFound();
  const holding = await prisma.holding.findUnique({
    where: { userId_projectId: { userId: user.id, projectId: project.id } },
    select: { units: true },
  });
  const available = project.totalUnits - project.soldUnits;

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <h1 className="text-2xl font-semibold">Invest Virtually</h1>
      <p className="text-sm text-muted">
        Simulated values only. Not real investments.
      </p>
      <Card>
        <p className="text-lg font-semibold">{project.title}</p>
        <p className="text-sm text-muted">
          Current unit value {formatInr(project.unitValuePaise)} · available{" "}
          {available}
        </p>
        <p className="mt-2 text-sm">
          Virtual Balance {formatInr(user.wallet?.balancePaise ?? 0)}
        </p>
        {project.ownerId === user.id ? (
          <p className="mt-4 text-sm text-muted">Project owners cannot invest in their own project.</p>
        ) : user.role === "ADMIN" || user.role === "FACULTY" ? (
          <p className="mt-4 text-sm text-muted">Admin and faculty accounts cannot invest.</p>
        ) : (
          <div className="mt-4">
            <InvestPanel
              projectId={project.id}
              title={project.title}
              unitValuePaise={project.unitValuePaise}
              availableUnits={available}
              balancePaise={user.wallet?.balancePaise ?? 0}
              heldUnits={holding?.units ?? 0}
            />
          </div>
        )}
      </Card>
    </div>
  );
}
