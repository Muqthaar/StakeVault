import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { Card } from "@/components/ui/Card";
import { prisma } from "@/lib/prisma";
import { formatInr } from "@/lib/utils";

export const metadata = { title: "Leaderboards" };

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const { period } = await searchParams;
  const since = new Date(new Date().getTime() - 7 * 86_400_000);
  const [projectRows, backerHoldings] = await Promise.all([
    prisma.transaction.groupBy({
      by: ["projectId"],
      where: {
        supportType: "MONEY",
        totalPaise: { gt: 0 },
        ...(period === "week" ? { createdAt: { gte: since } } : {}),
      },
      _sum: { totalPaise: true, units: true },
      _count: { userId: true },
      orderBy: { _sum: { totalPaise: "desc" } },
      take: 10,
    }),
    prisma.holding.findMany({
      where: { user: { emailVerifiedAt: { not: null }, isActive: true } },
      include: { project: { select: { unitValuePaise: true } }, user: { select: { id: true, name: true } } },
    }),
  ]);
  const projectIds = projectRows.map((row) => row.projectId);
  const projects = projectIds.length
    ? await prisma.project.findMany({ where: { id: { in: projectIds } }, select: { id: true, title: true, slug: true, status: true } })
    : [];
  const projectById = new Map(projects.map((project) => [project.id, project]));
  const backers = new Map<string, { name: string; invested: number; current: number }>();
  for (const holding of backerHoldings) {
    const row = backers.get(holding.userId) ?? { name: holding.user.name, invested: 0, current: 0 };
    row.invested += holding.investedPaise;
    row.current += holding.units * holding.project.unitValuePaise;
    backers.set(holding.userId, row);
  }
  const topBackers = [...backers.entries()]
    .map(([id, row]) => ({ id, ...row, growth: row.current - row.invested }))
    .sort((a, b) => b.growth - a.growth)
    .slice(0, 10);
  const session = await getSession();
  const viewer = session ? await prisma.user.findUnique({ where: { id: session.id }, select: { isActive: true, tokenVersion: true } }) : null;
  if (session && (!viewer?.isActive || viewer.tokenVersion !== session.tokenVersion)) redirect("/login");

  return (
    <div className="space-y-7">
      <header><h1 className="text-3xl font-semibold">Leaderboards</h1><p className="text-sm text-muted">Community activity from simulated backing only.</p></header>
      <nav className="flex gap-2">
        <Link href="/leaderboard?period=week" className={`inline-flex min-h-11 items-center rounded-full px-4 py-2 text-sm ${period === "week" ? "button-primary-gradient text-white" : "bg-surface-raised text-muted"}`}>This week</Link>
        <Link href="/leaderboard" className={`inline-flex min-h-11 items-center rounded-full px-4 py-2 text-sm ${period !== "week" ? "button-primary-gradient text-white" : "bg-surface-raised text-muted"}`}>All time</Link>
      </nav>
      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-xl font-semibold">Top projects</h2>
          <ol className="space-y-3">{projectRows.map((row, index) => {
            const project = projectById.get(row.projectId);
            return project?.status === "APPROVED" ? (
              <li key={row.projectId} className="flex items-center justify-between gap-3 border-b border-line pb-3">
                <span><strong className="mr-2 text-primary">{index + 1}.</strong><Link href={`/projects/${project.slug}`} className="font-medium hover:underline">{project.title}</Link></span>
                <span className="text-right text-sm text-muted">{formatInr(row._sum.totalPaise ?? 0)} virtual backing</span>
              </li>
            ) : null;
          })}</ol>
          {!projectRows.length ? <p className="text-sm text-muted">No backing activity yet.</p> : null}
        </Card>
        <Card>
          <h2 className="mb-1 text-xl font-semibold">Top verified backers</h2>
          <p className="mb-4 text-xs text-muted">Ranked by current portfolio value minus virtual cost basis.</p>
          <ol className="space-y-3">{topBackers.map((backer, index) => (
            <li key={backer.id} className="flex items-center justify-between border-b border-line pb-3 text-sm">
              <span><strong className="mr-2 text-primary">{index + 1}.</strong>{backer.name}</span>
              <span className={backer.growth >= 0 ? "text-success" : "text-danger"}>{backer.growth >= 0 ? "+" : "−"}{formatInr(Math.abs(backer.growth))}</span>
            </li>
          ))}</ol>
        </Card>
      </section>
    </div>
  );
}
