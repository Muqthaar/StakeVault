import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PnlText } from "@/components/projects/ProjectCard";
import { formatInr } from "@/lib/utils";
import Link from "next/link";
import { CountUp } from "@/components/motion/CountUp";
import { executeDuePledges } from "@/lib/pledges";
import { AllocationChart, ValueLineChart } from "@/components/charts/LazyCharts";

export const metadata = { title: "My Portfolio" };

export default async function PortfolioPage() {
  const user = await requireUser();
  if (!user) redirect("/login");
  if (user.emailVerifiedAt) await executeDuePledges(user.id);

  const today = new Date();
  const dayStart = new Date(today);
  dayStart.setHours(0, 0, 0, 0);
  const [holdings, recent] = await Promise.all([
    prisma.holding.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        units: true,
        avgPricePaise: true,
        investedPaise: true,
        project: { select: { title: true, slug: true, unitValuePaise: true } },
      },
    }),
    prisma.transaction.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        units: true,
        totalPaise: true,
        createdAt: true,
        project: { select: { title: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
  ]);

  const invested = holdings.reduce((s: number, h: typeof holdings[0]) => s + h.investedPaise, 0);
  const current = holdings.reduce(
    (s: number, h: typeof holdings[0]) => s + h.units * h.project.unitValuePaise,
    0,
  );
  const allocation = holdings.map((h: typeof holdings[0]) => ({
    name: h.project.title,
    value: h.units * h.project.unitValuePaise,
  }));
  const existingSnapshot = await prisma.portfolioSnapshot.findFirst({
    where: { userId: user.id, projectId: null, takenAt: { gte: dayStart } },
    select: { id: true },
  });
  if (!existingSnapshot) {
    await prisma.portfolioSnapshot.create({
      data: { userId: user.id, takenAt: today, valuePaise: current, investedPaise: invested },
    });
  }
  const snapshots = await prisma.portfolioSnapshot.findMany({
    where: { userId: user.id, projectId: null, takenAt: { gte: new Date(new Date().getTime() - 90 * 86_400_000) } },
    orderBy: { takenAt: "asc" },
    take: 90,
    select: { takenAt: true, valuePaise: true },
  });
  const priorSnapshot = snapshots.length > 1 ? snapshots[snapshots.length - 2] : null;
  const dayChange = priorSnapshot ? current - priorSnapshot.valuePaise : 0;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold">My Portfolio</h1>
        <p className="text-sm text-muted">Simulated values only. Not real investments.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <p className="text-sm text-muted">Virtual Balance</p>
          <p className="mt-2 text-2xl font-semibold">
            {formatInr(user.wallet?.balancePaise ?? 0)}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-muted">Invested / current</p>
          <p className="mt-2 text-2xl font-semibold"><CountUp value={current} format="inr" /></p>
          <p className="text-sm text-muted">Basis {formatInr(invested)}</p>
          <p className={`mt-1 text-sm ${dayChange >= 0 ? "text-success" : "text-danger"}`}>Day change {dayChange >= 0 ? "+" : ""}{formatInr(dayChange)}</p>
        </Card>
        <Card>
          <p className="text-sm text-muted">P&amp;L</p>
          <div className="mt-2">
            <PnlText invested={invested} current={current} />
          </div>
        </Card>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <h2 className="font-semibold">Allocation</h2>
          <AllocationChart data={allocation} />
        </Card>
        <Card>
          <h2 className="font-semibold">Recent activity</h2>
          {recent.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No activity yet.</p>
          ) : (
            <ul className="mt-3 space-y-3 text-sm">
              {recent.map((t: typeof recent[0]) => (
                <li key={t.id} className="flex justify-between gap-3">
                  <span>
                    {t.units} units in {t.project.title}
                  </span>
                  <span>{formatInr(t.totalPaise)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Portfolio value over time</h2>
          <nav className="flex gap-3 text-sm">
            <Link href="/portfolio/transactions" className="text-primary underline">Transactions</Link>
            <Link href="/portfolio/pledges" className="text-primary underline">Pledges</Link>
            <Link href="/portfolio/ledger" className="text-primary underline">Wallet ledger</Link>
            <Link href="/watchlist" className="text-primary underline">Watchlist</Link>
          </nav>
        </div>
        <ValueLineChart data={snapshots.map((snapshot) => ({ label: snapshot.takenAt.toLocaleDateString("en-IN", { month: "short", day: "numeric" }), value: snapshot.valuePaise }))} />
      </Card>
      <section>
        <h2 className="mb-3 text-xl font-semibold">Holdings</h2>
        {holdings.length === 0 ? (
          <Card>
            <p className="font-medium">Your vault is empty</p>
            <p className="mt-1 text-sm text-muted">
              Back a verified student project with virtual balance.
            </p>
            <Button href="/projects" className="mt-4">
              Explore Projects
            </Button>
          </Card>
        ) : (
          <div className="grid gap-3 md:hidden">
            {holdings.map((h: typeof holdings[0]) => {
              const cur = h.units * h.project.unitValuePaise;
              return (
                <Card key={h.id}>
                  <Link href={`/projects/${h.project.slug}`} className="font-semibold">
                    {h.project.title}
                  </Link>
                  <p className="text-sm text-muted">
                    {h.units} units · avg {formatInr(h.avgPricePaise)} · now{" "}
                    {formatInr(h.project.unitValuePaise)}
                  </p>
                  <p className="mt-1 text-sm">{formatInr(cur)}</p>
                  <PnlText invested={h.investedPaise} current={cur} />
                </Card>
              );
            })}
          </div>
        )}
        {holdings.length > 0 && (
          <div className="hidden overflow-x-auto rounded-2xl border border-line bg-white md:block">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Project</th>
                  <th className="px-4 py-3 font-medium">Units</th>
                  <th className="px-4 py-3 font-medium">Avg price</th>
                  <th className="px-4 py-3 font-medium">Current price</th>
                  <th className="px-4 py-3 font-medium">Current value</th>
                  <th className="px-4 py-3 font-medium">P&amp;L</th>
                </tr>
              </thead>
              <tbody>
                {holdings.map((h: typeof holdings[0]) => {
                  const cur = h.units * h.project.unitValuePaise;
                  return (
                    <tr key={h.id} className="border-t border-line">
                      <td className="px-4 py-3">
                        <Link href={`/projects/${h.project.slug}`} className="font-medium">
                          {h.project.title}
                        </Link>
                      </td>
                      <td className="px-4 py-3">{h.units}</td>
                      <td className="px-4 py-3">{formatInr(h.avgPricePaise)}</td>
                      <td className="px-4 py-3">{formatInr(h.project.unitValuePaise)}</td>
                      <td className="px-4 py-3">{formatInr(cur)}</td>
                      <td className="px-4 py-3">
                        <PnlText invested={h.investedPaise} current={cur} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
