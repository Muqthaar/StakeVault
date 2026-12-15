import { redirect } from "next/navigation";
import { publishUpdateAction, respondToTimeOfferAction } from "@/actions/owner";
import { ActionStateForm } from "@/components/ui/ActionStateForm";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { Sparkline } from "@/components/ui/Sparkline";
import { MilestoneProofForm } from "@/components/owner/MilestoneProofForm";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { STATUS_LABEL, formatInr } from "@/lib/utils";
import { getProjectHealthScore } from "@/lib/valuation";

export const metadata = { title: "My projects" };

const chartDays = 14;
const dayKey = (date: Date) => date.toISOString().slice(0, 10);

function dailyCounts(dates: Date[], now: Date) {
  const firstDay = new Date(now);
  firstDay.setUTCHours(0, 0, 0, 0);
  firstDay.setUTCDate(firstDay.getUTCDate() - (chartDays - 1));
  const counts = new Map<string, number>();
  for (const date of dates) {
    const key = dayKey(date);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from({ length: chartDays }, (_, index) => {
    const date = new Date(firstDay);
    date.setUTCDate(date.getUTCDate() + index);
    return counts.get(dayKey(date)) ?? 0;
  });
}

export default async function MyProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; submitted?: string }>;
}) {
  const user = await requireUser();
  if (!user) redirect("/login");
  const { created, submitted } = await searchParams;
  const now = new Date();
  const recentViewsSince = new Date(now);
  recentViewsSince.setUTCHours(0, 0, 0, 0);
  recentViewsSince.setUTCDate(recentViewsSince.getUTCDate() - (chartDays - 1));
  const [projects, offers] = await Promise.all([
    prisma.project.findMany({
      where: { ownerId: user.id },
      include: {
        milestones: { orderBy: { sortOrder: "asc" } },
        transactions: { select: { userId: true, createdAt: true } },
        watchlist: { select: { id: true } },
        views: { where: { viewedAt: { gte: recentViewsSince } }, select: { viewedAt: true } },
        evaluations: { select: { score: true } },
        updates: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.timeOffer.findMany({
      where: { project: { ownerId: user.id }, status: "PENDING" },
      include: { project: { select: { title: true } }, user: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-foreground">Owner dashboard</h1>
          <p className="mt-1 text-sm text-muted">Manage project progress and simulated backing.</p>
        </div>
        {user.emailVerifiedAt ? (
          <Button href="/my-projects/new">Create a project</Button>
        ) : null}
      </header>

      {created || submitted ? (
        <Card role="status">
          {created ? "Project submitted and waiting for admin review." : "Project submitted for admin review."}
        </Card>
      ) : null}
      {!user.emailVerifiedAt ? (
        <Card>
          <h2 className="font-semibold">Verify your email before submitting</h2>
          <p className="mt-1 text-sm text-muted">Project submissions and edits are available to verified members.</p>
        </Card>
      ) : null}

      {projects.length ? (
        <section className="grid gap-4 xl:grid-cols-2">
          {projects.map((project) => {
            const backerIds = new Set(project.transactions.map((transaction) => transaction.userId));
            const health = getProjectHealthScore({
              milestones: project.milestones,
              latestUpdateAt: project.updates[0]?.createdAt ?? null,
              backerCount: backerIds.size,
              facultyVerified: project.facultyVerified,
              adminScores: project.evaluations.map((evaluation) => evaluation.score),
              asOf: now,
            });
            const fundingProgress = project.totalUnits > 0
              ? Math.round((project.soldUnits / project.totalUnits) * 100)
              : 0;
            const nextMilestone = project.milestones.find((milestone) => !milestone.done);
            const backingTrend = dailyCounts(project.transactions.map((transaction) => transaction.createdAt), now);
            const viewTrend = dailyCounts(project.views.map((view) => view.viewedAt), now);
            const editable = ["DRAFT", "CHANGES_REQUESTED", "PENDING", "APPROVED"].includes(project.status);
            const editHref = `/my-projects/${project.id}/edit`;

            return (
              <Card key={project.id} className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-xl font-semibold">{project.title}</h2>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Badge variant={project.status === "APPROVED" ? "success" : project.status === "CHANGES_REQUESTED" ? "warning" : ["REJECTED", "SUSPENDED"].includes(project.status) ? "danger" : "neutral"}>
                        {STATUS_LABEL[project.status] ?? project.status}
                      </Badge>
                      <span className="text-sm text-muted">Health score {health.score}/100</span>
                    </div>
                  </div>
                  <ProgressRing value={fundingProgress} label={`${project.title} funding progress`} size={82} />
                </div>
                <div className="grid grid-cols-3 gap-3 text-sm">
                  <div><p className="text-xs text-muted">Backers</p><p className="font-semibold">{backerIds.size}</p></div>
                  <div><p className="text-xs text-muted">Watchlist adds</p><p className="font-semibold">{project.watchlist.length}</p></div>
                  <div><p className="text-xs text-muted">Views</p><p className="font-semibold">{Math.max(project.viewCount, project.views.length)}</p></div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-surface-raised p-3">
                    <p className="text-xs font-medium text-muted">Backings over the last 14 days</p>
                    <Sparkline values={backingTrend} label={`${project.title} daily backing activity`} />
                  </div>
                  <div className="rounded-xl bg-surface-raised p-3">
                    <p className="text-xs font-medium text-muted">Views over the last 14 days</p>
                    <Sparkline values={viewTrend} label={`${project.title} daily views`} />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                  <div className="text-sm">
                    <p className="text-muted">Virtual unit value · {formatInr(project.unitValuePaise)}</p>
                    <p className="mt-1">{nextMilestone ? `Next: ${nextMilestone.title}` : "All milestones complete"}</p>
                  </div>
                  <div className="flex gap-2">
                    {project.status === "APPROVED" ? <Button href={`/projects/${project.slug}`} variant="secondary" size="sm">View page</Button> : null}
                    {editable ? <Button href={editHref} variant="ghost" size="sm">Edit</Button> : null}
                  </div>
                </div>

                {user.emailVerifiedAt && project.milestones.length ? (
                  <section className="space-y-3 border-t border-line pt-4">
                    <h3 className="font-semibold">Milestones</h3>
                    {project.milestones.map((milestone) => (
                      <div key={milestone.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-surface-raised p-3">
                        <div>
                          <p className="font-medium">{milestone.done ? "Completed" : "In progress"} · {milestone.title}</p>
                          {milestone.targetDate ? <p className="mt-1 text-xs text-muted">Target {milestone.targetDate.toLocaleDateString("en-IN")}</p> : null}
                          {milestone.verifiedByAdmin ? <p className="mt-1 text-xs font-medium text-success">Verified by admin</p> : null}
                        </div>
                        <MilestoneProofForm milestoneId={milestone.id} done={milestone.done} />
                      </div>
                    ))}
                  </section>
                ) : null}

                {user.emailVerifiedAt ? (
                  <ActionStateForm action={publishUpdateAction.bind(null, project.id)} initialState={{}} className="space-y-2 border-t border-line pt-4">
                    <h3 className="font-semibold">Post an update</h3>
                    <input name="title" placeholder="Update title" maxLength={120} required className="w-full rounded-xl border border-line bg-surface px-3 py-2" />
                    <textarea name="body" placeholder="Write paragraphs; use **bold**, [link](https://...), or ![image](https://...)." maxLength={5000} required rows={4} className="w-full rounded-xl border border-line bg-surface p-3" />
                    <Button type="submit" size="sm">Publish update</Button>
                  </ActionStateForm>
                ) : null}
              </Card>
            );
          })}
        </section>
      ) : (
        <Card className="space-y-3">
          <h2 className="text-xl font-semibold">Start with your first project</h2>
          <p className="text-sm text-muted">Build a clear project profile and invite the community to support your work.</p>
          {user.emailVerifiedAt ? <Button href="/my-projects/new">Create project</Button> : null}
        </Card>
      )}

      {offers.length ? (
        <section className="space-y-4">
          <h2 className="text-2xl font-semibold">Mentoring inbox</h2>
          {offers.map((offer) => (
            <Card key={offer.id} className="space-y-3">
              <div>
                <h3 className="font-semibold">{offer.user.name} offered to help {offer.project.title}</h3>
                <p className="text-sm text-muted">{offer.hours} hours · {offer.message}</p>
              </div>
              <ActionStateForm action={respondToTimeOfferAction.bind(null, offer.id)} initialState={{}} className="flex flex-wrap items-end gap-3">
                <label className="min-w-52 flex-1 text-sm font-medium">
                  Message (optional)
                  <input name="message" maxLength={500} className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2" />
                </label>
                <Button type="submit" size="sm" name="status" value="ACCEPTED">Accept</Button>
                <Button type="submit" size="sm" variant="secondary" name="status" value="DECLINED">Decline</Button>
              </ActionStateForm>
            </Card>
          ))}
        </section>
      ) : null}

      <p className="text-xs text-muted">All wallet balances and backing values are simulated only. No real money is involved.</p>
    </div>
  );
}
