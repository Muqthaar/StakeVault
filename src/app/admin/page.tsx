import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { formatInr } from "@/lib/utils";
import {
  verifyMilestone,
} from "@/actions/admin";
import { MentorReviewActions } from "@/components/admin/MentorReviewActions";
import { ActionStateForm } from "@/components/ui/ActionStateForm";
import { getProjectHealthScore, suggestedUnitValuePaise } from "@/lib/valuation";
import Link from "next/link";
import { CountUp } from "@/components/motion/CountUp";
import { ReportModerationForm, UserActiveForm } from "@/components/admin/AdminGovernanceForms";
import { WalletAdjustmentForm } from "@/components/admin/WalletAdjustmentForm";
import { AllocationChart, CountLineChart, ValueLineChart } from "@/components/charts/LazyCharts";

export const metadata = { title: "Admin" };

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const admin = await requireAdmin();
  if (!admin) redirect("/home");
  const { q } = await searchParams;

  const [usersCount, projects, txs, users, mentorRequests, commentReports] = await Promise.all([
    prisma.user.count(),
    prisma.project.findMany({
      where: q ? { title: { contains: q } } : undefined,
      include: {
        owner: { select: { name: true } },
        milestones: {
          select: { id: true, title: true, done: true, verifiedByAdmin: true },
        },
        updates: { select: { createdAt: true }, orderBy: { createdAt: "desc" }, take: 1 },
        evaluations: { select: { score: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.transaction.findMany({
      select: {
        id: true, units: true, totalPaise: true,
        user: { select: { name: true } },
        project: { select: { title: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, email: true, role: true, isActive: true, wallet: { select: { balancePaise: true } } },
    }),
    prisma.user.findMany({
      where: { expertStatus: "PENDING" },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, email: true, emailVerifiedAt: true, domain: true, expertise: true, bio: true },
    }),
    prisma.report.findMany({
      where: { targetType: "COMMENT", status: "OPEN" },
      include: { reporter: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
      take: 50,
    }),
  ]);
  const reportedComments = commentReports.length
    ? await prisma.comment.findMany({
        where: { id: { in: commentReports.map((report) => report.targetId) } },
        include: { project: { select: { title: true, slug: true } } },
      })
    : [];
  const reportedCommentById = new Map(reportedComments.map((comment) => [comment.id, comment]));

  const backerRows = projects.length
    ? await prisma.transaction.findMany({
        where: { projectId: { in: projects.map((project) => project.id) }, supportType: "MONEY", totalPaise: { gt: 0 } },
        distinct: ["projectId", "userId"],
        select: { projectId: true, userId: true },
      })
    : [];
  const backerCounts = new Map<string, number>();
  for (const row of backerRows) backerCounts.set(row.projectId, (backerCounts.get(row.projectId) ?? 0) + 1);
  const projectValuations = new Map(projects.map((project) => {
    const health = getProjectHealthScore({
      milestones: project.milestones,
      latestUpdateAt: project.updates[0]?.createdAt ?? null,
      backerCount: backerCounts.get(project.id) ?? 0,
      facultyVerified: project.facultyVerified,
      adminScores: project.evaluations.map((evaluation) => evaluation.score),
    });
    const suggestedPaise = suggestedUnitValuePaise({
      fundingGoalPaise: project.fundingGoalPaise,
      totalUnits: project.totalUnits,
      proposedUnitValuePaise: project.proposedUnitValuePaise,
    });
    return [project.id, { health, suggestedPaise }] as const;
  }));

  const pending = projects.filter((p: typeof projects[0]) => p.status === "PENDING" || p.status === "CHANGES_REQUESTED");

  const now = new Date().getTime();
  const [
    activeInvestors,
    newUsersThisWeek,
    statusCounts,
    investmentTotals,
    signupRows,
    backingRows,
    categoryRows,
    openReports,
  ] = await Promise.all([
    prisma.holding.groupBy({ by: ["userId"], where: { units: { gt: 0 } } }),
    prisma.user.count({ where: { createdAt: { gte: new Date(now - 7 * 86_400_000) } } }),
    prisma.project.groupBy({ by: ["status"], _count: { id: true } }),
    prisma.transaction.aggregate({ where: { totalPaise: { gt: 0 }, supportType: "MONEY" }, _sum: { totalPaise: true } }),
    prisma.user.findMany({ where: { createdAt: { gte: new Date(now - 14 * 86_400_000) } }, select: { createdAt: true } }),
    prisma.transaction.findMany({ where: { createdAt: { gte: new Date(now - 14 * 86_400_000) }, totalPaise: { gt: 0 }, supportType: "MONEY" }, select: { createdAt: true, totalPaise: true } }),
    prisma.transaction.findMany({ where: { totalPaise: { gt: 0 }, supportType: "MONEY" }, select: { totalPaise: true, project: { select: { category: true } } } }),
    prisma.report.count({ where: { status: "OPEN" } }),
  ]);
  const dailyLabels = Array.from({ length: 14 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - 13 + index);
    return date.toISOString().slice(0, 10);
  });
  const signupByDay = new Map(dailyLabels.map((label) => [label, 0]));
  const backingByDay = new Map(dailyLabels.map((label) => [label, 0]));
  for (const row of signupRows) {
    const key = row.createdAt.toISOString().slice(0, 10);
    signupByDay.set(key, (signupByDay.get(key) ?? 0) + 1);
  }
  for (const row of backingRows) {
    const key = row.createdAt.toISOString().slice(0, 10);
    backingByDay.set(key, (backingByDay.get(key) ?? 0) + row.totalPaise);
  }
  const statusMap = new Map(statusCounts.map((row) => [row.status, row._count.id]));
  const categoryMap = new Map<string, number>();
  for (const row of categoryRows) categoryMap.set(row.project.category, (categoryMap.get(row.project.category) ?? 0) + row.totalPaise);
  const top = [...projects]
    .filter((p: typeof projects[0]) => p.status === "APPROVED")
    .sort((a: typeof projects[0], b: typeof projects[0]) => b.soldUnits * b.unitValuePaise - a.soldUnits * a.unitValuePaise)[0];

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-semibold">Admin dashboard</h1>
      <nav className="flex flex-wrap gap-3 text-sm"><Link href="/api/admin/export/users" className="text-primary underline">Export users CSV</Link><Link href="/api/admin/export/transactions" className="text-primary underline">Export transactions CSV</Link><Link href="/api/admin/export/projects" className="text-primary underline">Export projects CSV</Link></nav>
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <p className="text-sm text-muted">Users</p>
          <p className="text-2xl font-semibold"><CountUp value={usersCount} /></p>
        </Card>
        <Card>
          <p className="text-sm text-muted">Projects</p>
          <p className="text-2xl font-semibold"><CountUp value={[...statusCounts].reduce((sum, row) => sum + row._count.id, 0)} /></p>
        </Card>
        <Card>
          <p className="text-sm text-muted">Virtual invested</p>
          <p className="text-2xl font-semibold"><CountUp value={investmentTotals._sum.totalPaise ?? 0} format="inr" /></p>
        </Card>
        <Card>
          <p className="text-sm text-muted">Top project</p>
          <p className="text-lg font-semibold">{top?.title ?? "—"}</p>
        </Card>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Card><p className="text-sm text-muted">Active investors</p><p className="text-2xl font-semibold"><CountUp value={activeInvestors.length} /></p></Card>
        <Card><p className="text-sm text-muted">New users this week</p><p className="text-2xl font-semibold"><CountUp value={newUsersThisWeek} /></p></Card>
        <Card><p className="text-sm text-muted">Open reports</p><p className="text-2xl font-semibold"><CountUp value={openReports} /></p></Card>
      </div>
      <section className="grid gap-4 lg:grid-cols-2">
        <Card><h2 className="font-semibold">Signups per day</h2><CountLineChart data={dailyLabels.map((date) => ({ label: date.slice(5), value: signupByDay.get(date) ?? 0 }))} /></Card>
        <Card><h2 className="font-semibold">Virtual backings per day</h2><ValueLineChart data={dailyLabels.map((date) => ({ label: date.slice(5), value: backingByDay.get(date) ?? 0 }))} /></Card>
        <Card><h2 className="font-semibold">Virtual funding by category</h2><AllocationChart data={[...categoryMap].map(([name, value]) => ({ name, value }))} /></Card>
        <Card><h2 className="font-semibold">Projects by status</h2><ul className="mt-3 space-y-2 text-sm">{[...statusMap].map(([status, count]) => <li key={status} className="flex justify-between"><span>{status}</span><strong>{count}</strong></li>)}</ul></Card>
      </section>
      <Card><h2 className="font-semibold">Needs attention</h2><ul className="mt-3 flex flex-wrap gap-4 text-sm"><li><Link href="/admin/review" className="text-primary underline">{pending.length} projects awaiting review</Link></li><li><Link href="/admin/reports" className="text-primary underline">{openReports} open reports</Link></li><li><Link href="/admin/users?role=FACULTY" className="text-primary underline">Verify faculty accounts</Link></li></ul></Card>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Pending projects</h2>
        {pending.length === 0 ? (
          <Card>No projects waiting for review.</Card>
        ) : (
          <div className="space-y-3">
            {pending.map((p: typeof pending[0]) => (
              (() => {
                const valuation = projectValuations.get(p.id);
                return (
              <Card key={p.id} className="space-y-3">
                <div>
                  <p className="font-semibold">{p.title}</p>
                  <p className="text-sm text-muted">
                    {p.owner.name} · {p.category} · {p.stage}
                  </p>
                  <p className="mt-2 text-sm text-muted">
                    Health {valuation?.health.score ?? 0}/100 · suggested unit {formatInr(valuation?.suggestedPaise ?? 0)} · owner proposal {formatInr(p.proposedUnitValuePaise ?? 0)}
                  </p>
                  <p className="text-xs text-muted">
                    Milestones {Math.round(valuation?.health.breakdown.milestoneProgress ?? 0)}/35 · updates {Math.round(valuation?.health.breakdown.updateRecency ?? 0)}/20 · backers {Math.round(valuation?.health.breakdown.backerCount ?? 0)}/15 · faculty {Math.round(valuation?.health.breakdown.facultyVerification ?? 0)}/15 · admin {Math.round(valuation?.health.breakdown.adminRating ?? 0)}/15
                  </p>
                </div>
                <Button href={`/admin/review/${p.id}`} size="sm">Open full review</Button>
              </Card>
                );
              })()
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Reported discussion posts</h2>
        {commentReports.length === 0 ? (
          <Card>No open discussion reports.</Card>
        ) : (
          <div className="space-y-3">
            {commentReports.map((report) => {
              const comment = reportedCommentById.get(report.targetId);
              return (
                <Card key={report.id} className="space-y-3">
                  <p className="text-sm text-muted">
                    {report.reporter.name} reported a post in {comment?.project.title ?? "an unavailable project"}: {report.reason}
                  </p>
                  {comment ? (
                    <>
                      <p className="whitespace-pre-wrap text-sm">{comment.body}</p>
                      <ReportModerationForm reportId={commentReports.find((item) => item.targetId === comment.id)?.id ?? ""} />
                    </>
                  ) : <p className="text-sm text-muted">The reported post is unavailable.</p>}
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Mentor access requests</h2>
        {mentorRequests.length === 0 ? (
          <Card>No mentor requests waiting for review.</Card>
        ) : (
          <div className="space-y-3">
            {mentorRequests.map((mentor) => (
              <Card key={mentor.id} className="space-y-3">
                <div>
                  <p className="font-semibold">{mentor.name}</p>
                  <p className="text-sm text-muted">{mentor.email} · {mentor.emailVerifiedAt ? "Email verified" : "Email not verified"}</p>
                  <p className="mt-1 text-sm">{mentor.domain || "Domain not provided"} · {mentor.expertise || "Expertise not provided"}</p>
                  {mentor.bio ? <p className="mt-1 text-sm text-muted">{mentor.bio}</p> : null}
                </div>
                <MentorReviewActions userId={mentor.id} />
              </Card>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Project management</h2>
        <form className="mb-3">
          <label className="text-sm font-medium">
            Search
            <input name="q" defaultValue={q} className="ml-2 rounded-xl border border-line px-3 py-2" />
          </label>
        </form>
        <div className="space-y-3">
          {projects.map((p: typeof projects[0]) => (
            <Card key={p.id} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">{p.title}</p>
                  <p className="text-sm text-muted">
                    {p.status} · score {p.score} · {formatInr(p.unitValuePaise)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button href="/admin/projects" size="sm" variant="secondary">Manage projects</Button>
                </div>
              </div>
              {p.milestones.some((milestone) => milestone.done && !milestone.verifiedByAdmin) ? (
                <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                  <p className="text-sm font-medium text-muted">Completed milestones awaiting verification:</p>
                  {p.milestones
                    .filter((milestone) => milestone.done && !milestone.verifiedByAdmin)
                    .map((milestone) => (
                      <ActionStateForm
                        key={milestone.id}
                        action={verifyMilestone.bind(null, milestone.id)}
                        initialState={{}}
                      >
                        <input type="hidden" name="intent" value="verify" />
                        <Button type="submit" size="sm" variant="secondary">
                          Verify: {milestone.title}
                        </Button>
                      </ActionStateForm>
                    ))}
                </div>
              ) : null}
              <Link href={`/admin/review/${p.id}`} className="text-sm text-primary underline">Open project valuation and review</Link>
            </Card>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">User management</h2>
        <div className="space-y-2">
          {users.map((u: typeof users[0]) => (
            <Card key={u.id} className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium">{u.name}</p>
                <p className="text-sm text-muted">
                  {u.email} · {u.role} · {u.isActive ? "Active" : "Deactivated"} ·{" "}
                  {formatInr(u.wallet?.balancePaise ?? 0)}
                </p>
                {u.id !== admin.id ? <WalletAdjustmentForm userId={u.id} /> : null}
              </div>
              {u.id !== admin.id ? <UserActiveForm userId={u.id} active={u.isActive} /> : null}
            </Card>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Transactions</h2>
        <p className="mb-2 text-sm text-muted">Read-only virtual investment ledger.</p>
        <div className="space-y-2">
          {txs.map((t: typeof txs[0]) => (
            <Card key={t.id} className="flex justify-between text-sm">
              <span>
                {t.user.name} → {t.project.title} ({t.units} units)
              </span>
              <span>{formatInr(t.totalPaise)}</span>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
