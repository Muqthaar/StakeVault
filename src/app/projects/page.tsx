import { prisma } from "@/lib/prisma";
import { ProjectResults } from "@/components/projects/ProjectResults";
import { ProjectFilters } from "@/components/projects/ProjectFilters";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { Prisma } from "@prisma/client";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { getProjectHealthScore } from "@/lib/valuation";
import { getSettingValues } from "@/lib/settings";

export const metadata = { title: "Projects" };

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    category?: string;
    stage?: string;
    type?: string;
    risk?: string;
    maxFunding?: string;
    tab?: string;
    sort?: string;
  }>;
}) {
  const { q, category, stage, type, risk, maxFunding, tab, sort } = await searchParams;
  const where: Prisma.ProjectWhereInput = { status: "APPROVED" };
  const search = q?.trim().slice(0, 100);
  if (search) {
    where.OR = [
      { title: { contains: search } },
      { problem: { contains: search } },
      { solution: { contains: search } },
    ];
  }
  if (category) where.category = category;
  if (stage) where.stage = stage;
  if (type) where.projectType = type;
  const maxRupees = Number(maxFunding);
  if (Number.isFinite(maxRupees) && maxRupees > 0) where.fundingGoalPaise = { lte: Math.round(maxRupees * 100) };
  const now = new Date();
  if (tab === "closing") where.deadline = { gte: now, lte: new Date(now.getTime() + 7 * 86_400_000) };
  if (tab === "mentors") where.OR = [
    ...(where.OR ?? []),
    { investmentMode: { in: ["TIME", "BOTH"] } },
    { mentorSupportNeeded: { not: null } },
  ];

  const [projects, recentBacking, backerRows, viewer, settings] = await Promise.all([
    prisma.project.findMany({
      where,
      select: {
        id: true,
        ownerId: true,
        slug: true,
        title: true,
        facultyVerified: true,
        category: true,
        stage: true,
        problem: true,
        solution: true,
        imageGradient: true,
        imageUrl: true,
        coverImageUrl: true,
        score: true,
        unitValuePaise: true,
        soldUnits: true,
        totalUnits: true,
        fundingGoalPaise: true,
        risks: true,
        deadline: true,
        createdAt: true,
        owner: { select: { name: true } },
        members: { select: { name: true } },
        milestones: { select: { done: true, verifiedByAdmin: true } },
        updates: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
        evaluations: { select: { score: true } },
      },
    }),
    prisma.transaction.groupBy({
      by: ["projectId"],
      where: { supportType: "MONEY", totalPaise: { gt: 0 }, createdAt: { gte: new Date(now.getTime() - 7 * 86_400_000) } },
      _sum: { units: true },
    }),
    prisma.transaction.groupBy({
      by: ["projectId", "userId"],
      where: { supportType: "MONEY", totalPaise: { gt: 0 } },
    }),
    requireUser(),
    getSettingValues(),
  ]);
  const backerCounts = new Map<string, number>();
  for (const row of backerRows) backerCounts.set(row.projectId, (backerCounts.get(row.projectId) ?? 0) + 1);
  const recentUnits = new Map(recentBacking.map((row) => [row.projectId, row._sum.units ?? 0]));
  const watchedIds = viewer?.emailVerifiedAt
    ? new Set((await prisma.watchlist.findMany({ where: { userId: viewer.id }, select: { projectId: true } })).map((item) => item.projectId))
    : new Set<string>();
  const enriched = projects.map((project) => ({
    ...project,
    backers: backerCounts.get(project.id) ?? 0,
    recentUnits: recentUnits.get(project.id) ?? 0,
    healthScore: getProjectHealthScore({
      milestones: project.milestones,
      latestUpdateAt: project.updates[0]?.createdAt ?? null,
      backerCount: backerCounts.get(project.id) ?? 0,
      facultyVerified: project.facultyVerified,
      adminScores: project.evaluations.map((evaluation) => evaluation.score),
      asOf: now,
    }).score,
    daysLeft: project.deadline ? Math.ceil((project.deadline.getTime() - now.getTime()) / 86_400_000) : null,
    isWatching: watchedIds.has(project.id),
    canWatchlist: Boolean(viewer?.emailVerifiedAt && viewer.role !== "ADMIN" && viewer.role !== "FACULTY" && project.ownerId !== viewer.id),
  }));
  let visibleProjects = enriched.filter((project) => (
    risk === "lower" ? project.healthScore >= 75 :
      risk === "moderate" ? project.healthScore >= 50 && project.healthScore < 75 :
        risk === "higher" ? project.healthScore < 50 : true
  ));
  const selectedSort = sort || (tab === "new" ? "new" : tab === "closing" ? "closing" : tab === "funded" ? "funded" : tab === "rated" ? "rated" : "trending");
  visibleProjects = [...visibleProjects].sort((a, b) => {
    if (selectedSort === "new") return b.createdAt.getTime() - a.createdAt.getTime();
    if (selectedSort === "funded") return b.soldUnits - a.soldUnits;
    if (selectedSort === "closing") return (a.deadline?.getTime() ?? Infinity) - (b.deadline?.getTime() ?? Infinity);
    if (selectedSort === "rated") return b.healthScore - a.healthScore;
    return b.recentUnits - a.recentUnits;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Explore Projects</h1>
        <p className="text-sm text-muted">
          A marketplace of verified student projects. Simulated values only.
        </p>
      </div>
      <Suspense>
        <ProjectFilters categories={settings.categories.split(/\r?\n/).filter(Boolean)} />
      </Suspense>
      {visibleProjects.length === 0 ? (
        <Card variant="highlight">
          <p className="font-medium text-foreground">No matching projects</p>
          <p className="mt-1 text-sm text-muted">Try another category or clear filters.</p>
          <Button href="/projects" className="mt-4">
            Reset filters
          </Button>
        </Card>
      ) : (
        <ProjectResults projects={visibleProjects.map((project) => ({
          ...project,
          riskNotes: project.risks,
          teamSize: project.members.length,
          milestonesDone: project.milestones.filter((milestone) => milestone.done && milestone.verifiedByAdmin).length,
          milestoneCount: project.milestones.length,
        }))} />
      )}
    </div>
  );
}
