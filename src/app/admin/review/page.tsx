import Link from "next/link";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata = { title: "Project review queue" };

export default async function ReviewQueuePage() {
  const admin = await requireAdmin();
  if (!admin) redirect("/login");
  const projects = await prisma.project.findMany({
    where: { status: { in: ["PENDING", "CHANGES_REQUESTED"] } },
    select: { id: true, title: true, category: true, status: true, updatedAt: true, owner: { select: { name: true } } },
    orderBy: [{ status: "asc" }, { updatedAt: "asc" }],
  });
  return (
    <div className="space-y-4">
      <header><h1 className="text-3xl font-semibold">Review queue</h1><p className="text-sm text-muted">Pending submissions and owner resubmissions.</p></header>
      {projects.length ? projects.map((project) => (
        <Card key={project.id} className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-semibold">{project.title}</h2><p className="text-sm text-muted">{project.owner.name} · {project.category} · {project.status} · Updated {project.updatedAt.toLocaleDateString("en-IN")}</p></div>
          <Link href={`/admin/review/${project.id}`} className="inline-flex min-h-11 items-center rounded-xl button-primary-gradient px-4 py-2 text-sm font-semibold text-white">Review project</Link>
        </Card>
      )) : <Card>No projects are awaiting review.</Card>}
    </div>
  );
}
