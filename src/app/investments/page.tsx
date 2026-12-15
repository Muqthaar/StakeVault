import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { formatInr } from "@/lib/utils";
import Link from "next/link";

export const metadata = { title: "Investments", robots: { index: false, follow: false } };

export default async function InvestmentsPage() {
  const user = await requireUser();
  if (!user) redirect("/login");
  const txs = await prisma.transaction.findMany({
    where: { userId: user.id },
    select: {
      id: true,
      units: true,
      unitPricePaise: true,
      totalPaise: true,
      createdAt: true,
      project: { select: { slug: true, title: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">Investment history</h1>
      {txs.length === 0 ? (
        <Card>
          <p>No virtual investments yet.</p>
          <Button href="/projects" className="mt-3">
            Explore Projects
          </Button>
        </Card>
      ) : (
        <div className="space-y-3">
          {txs.map((t: typeof txs[0]) => (
            <Card key={t.id} className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <Link href={`/projects/${t.project.slug}`} className="font-semibold">
                  {t.project.title}
                </Link>
                <p className="text-sm text-muted">
                  {t.units} units at {formatInr(t.unitPricePaise)}
                </p>
              </div>
              <div className="text-right">
                <p className="font-medium">{formatInr(t.totalPaise)}</p>
                <p className="text-xs text-muted">
                  {t.createdAt.toLocaleString("en-IN")}
                </p>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
