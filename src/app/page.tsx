import { prisma } from "@/lib/prisma";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { BackingTicker, CountUp, FadeIn, Stagger, StaggerItem, TiltCard } from "@/components/motion";
import { formatInr } from "@/lib/utils";
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  LineChart,
  Search,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { CATEGORIES } from "@/lib/utils";

const steps = [
  { icon: Search, title: "Explore", body: "Browse student projects by category, stage, and traction." },
  { icon: Compass, title: "Understand", body: "Review the problem, team, milestones, and project risks." },
  { icon: Sparkles, title: "Back virtually", body: "Use your simulated wallet to support promising work." },
  { icon: LineChart, title: "Track", body: "Follow milestones and simulated project performance." },
];

export default async function LandingPage() {
  const [featured, leaderboardProjects, latestBackings, projectCount, backers, funds] = await Promise.all([
    prisma.project.findMany({
      where: { status: "APPROVED" },
      select: {
        id: true, slug: true, title: true, category: true, stage: true,
        problem: true, solution: true, imageGradient: true, imageUrl: true,
        coverImageUrl: true, score: true, unitValuePaise: true,
        soldUnits: true, totalUnits: true,
        owner: { select: { name: true } },
        members: { select: { name: true } },
      },
      orderBy: { score: "desc" },
      take: 6,
    }),
    prisma.project.findMany({
      where: { status: "APPROVED" },
      select: {
        id: true,
        title: true,
        slug: true,
        category: true,
        score: true,
        soldUnits: true,
        unitValuePaise: true,
      },
      orderBy: { soldUnits: "desc" },
      take: 20,
    }),
    prisma.transaction.findMany({
      where: { supportType: "MONEY", totalPaise: { gt: 0 } },
      select: {
        id: true,
        units: true,
        totalPaise: true,
        project: { select: { title: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.project.count({ where: { status: "APPROVED" } }),
    prisma.transaction.findMany({
      where: { supportType: "MONEY", totalPaise: { gt: 0 } },
      distinct: ["userId"],
      select: { userId: true },
    }),
    prisma.transaction.aggregate({
      where: { supportType: "MONEY", totalPaise: { gt: 0 } },
      _sum: { totalPaise: true },
    }),
  ]);
  const leaders = [...leaderboardProjects].sort(
    (left, right) => right.soldUnits * right.unitValuePaise - left.soldUnits * left.unitValuePaise,
  );
  const raisedPaise = funds._sum.totalPaise ?? 0;

  return (
    <div className="space-y-6 pb-6 sm:space-y-16 lg:space-y-20">
      <section className="hero-mesh relative -mx-4 overflow-hidden border-y border-white/10 px-5 py-6 text-white sm:mx-0 sm:rounded-[2rem] sm:border sm:px-9 sm:py-16 lg:px-14 lg:py-20">
        <div className="relative mx-auto max-w-5xl">
          <FadeIn>
            <Badge variant="brand" className="border-white/15 bg-white/10 text-indigo-100">
              Student projects · simulated values only
            </Badge>
          </FadeIn>
          <div className="mt-6 grid items-end gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(260px,0.85fr)] lg:gap-12">
            <FadeIn delay={0.06}>
              <p className="text-sm font-semibold uppercase tracking-[0.12em] text-teal-200">
                Ideas deserve a first believer
              </p>
                  <h1 className="mt-3 max-w-3xl text-3xl font-bold leading-[1.08] text-white sm:text-5xl lg:text-6xl">
                    Back big ideas before they’re big.
              </h1>
                  <p className="mt-4 max-w-xl text-sm leading-6 text-indigo-100 sm:mt-5 sm:text-lg sm:leading-7">
                Discover student-built projects, support their progress with a virtual wallet, and follow every milestone. No real payments, shares, or banking.
              </p>
              <div className="mt-5 flex flex-wrap gap-3 sm:mt-7">
                <Button href="/projects" className="px-4 py-2.5 sm:px-6 sm:py-3 sm:text-base">Explore projects <ArrowRight className="h-4 w-4" aria-hidden="true" /></Button>
                <Button href="/register" variant="secondary" className="border-white/20 bg-white/10 px-4 py-2.5 text-white hover:bg-white/15 sm:px-6 sm:py-3 sm:text-base">
                  Start with ₹10,000
                </Button>
              </div>
            </FadeIn>
            <FadeIn delay={0.15} className="hidden lg:block lg:justify-self-end">
              <div className="grid w-full max-w-sm grid-cols-2 gap-x-5 gap-y-5 border-l border-white/20 pl-5 sm:pl-7">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-indigo-200">Approved projects</p>
                  <p className="mt-1 text-3xl font-semibold text-white"><CountUp value={projectCount} /></p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-indigo-200">Virtual backers</p>
                  <p className="mt-1 text-3xl font-semibold text-white"><CountUp value={backers.length} /></p>
                </div>
                <div className="col-span-2 border-t border-white/15 pt-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-indigo-200">Virtual funds raised</p>
                  <p className="mt-1 text-2xl font-semibold text-white"><CountUp value={raisedPaise} format="inr" /></p>
                  <p className="mt-1 text-xs text-indigo-200">Simulated activity, not real investment.</p>
                </div>
              </div>
            </FadeIn>
          </div>

          <div className="mt-7 border-t border-white/15 pt-3 sm:mt-10 sm:pt-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-teal-200">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-300 opacity-60 motion-reduce:animate-none" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-teal-200" />
              </span>
              Recent virtual backings
            </div>
            {latestBackings.length ? (
              <BackingTicker items={latestBackings.map((backing) => ({
                id: backing.id,
                projectTitle: backing.project.title,
                units: backing.units,
                totalLabel: formatInr(backing.totalPaise),
              }))} />
            ) : (
              <p className="text-sm text-indigo-100">Your first virtual backing could be the one that starts it.</p>
            )}
          </div>
        </div>
      </section>

      <section aria-label="Marketplace statistics" className="grid grid-cols-3 gap-x-3 gap-y-2 border-b border-line pb-4 lg:hidden">
        <div>
          <p className="text-[10px] font-medium uppercase leading-4 tracking-wide text-muted">Approved projects</p>
          <p className="mt-1 text-xl font-semibold text-foreground"><CountUp value={projectCount} /></p>
        </div>
        <div>
          <p className="text-[10px] font-medium uppercase leading-4 tracking-wide text-muted">Virtual backers</p>
          <p className="mt-1 text-xl font-semibold text-foreground"><CountUp value={backers.length} /></p>
        </div>
        <div>
          <p className="text-[10px] font-medium uppercase leading-4 tracking-wide text-muted">Funds raised</p>
          <p className="mt-1 text-xl font-semibold text-foreground"><CountUp value={raisedPaise} format="inr" /></p>
        </div>
      </section>

      <section aria-labelledby="featured-title">
        <FadeIn className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">On the board</p>
            <h2 id="featured-title" className="mt-2 text-2xl font-bold text-foreground sm:text-3xl">Projects with momentum</h2>
            <p className="mt-1 text-sm text-muted">Verified student work ready for virtual support.</p>
          </div>
          <Link href="/projects" className="hidden items-center gap-1 text-sm font-semibold text-primary hover:text-accent sm:inline-flex">
            All projects <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </FadeIn>
        <Stagger className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((project) => (
            <StaggerItem key={project.id} className="h-full">
              <TiltCard className="h-full">
                <ProjectCard project={project} />
              </TiltCard>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      <section aria-labelledby="how-title">
        <FadeIn>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">A clear path from idea to progress</p>
          <h2 id="how-title" className="mt-2 text-2xl font-bold text-foreground sm:text-3xl">How StakeVault works</h2>
        </FadeIn>
        <Stagger className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <StaggerItem key={step.title}>
              <Card variant="solid" className="h-full p-5">
                <div className="flex items-center justify-between">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-light text-primary">
                    <step.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-semibold tabular-nums text-muted">0{index + 1}</span>
                </div>
                <h3 className="mt-4 font-semibold text-foreground">{step.title}</h3>
                <p className="mt-1 text-sm leading-6 text-muted">{step.body}</p>
              </Card>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      <section aria-labelledby="categories-title">
        <FadeIn className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">Find your corner</p>
            <h2 id="categories-title" className="mt-2 text-2xl font-bold text-foreground sm:text-3xl">Explore by category</h2>
          </div>
          <Compass className="hidden h-6 w-6 text-accent sm:block" aria-hidden="true" />
        </FadeIn>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {CATEGORIES.map((category, index) => (
            <FadeIn key={category} delay={index * 0.035}>
              <Link
                href={`/projects?category=${encodeURIComponent(category)}`}
                className="group flex min-h-16 items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3.5 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-surface-raised"
              >
                {category}
                <ArrowUpRight className="h-4 w-4 shrink-0 text-muted transition-colors group-hover:text-primary" aria-hidden="true" />
              </Link>
            </FadeIn>
          ))}
        </div>
      </section>

      <section aria-labelledby="leaderboard-title" className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
        <FadeIn>
          <Badge variant="brand">The project board</Badge>
          <h2 id="leaderboard-title" className="mt-4 text-2xl font-bold text-foreground sm:text-3xl">Community support, made visible.</h2>
          <p className="mt-3 max-w-lg text-sm leading-6 text-muted">
            See which approved projects are drawing the most virtual backing. Every figure is simulated and exists for learning only.
          </p>
          <Button href="/projects" variant="secondary" className="mt-5">Browse all projects <ArrowRight className="h-4 w-4" aria-hidden="true" /></Button>
        </FadeIn>
        <FadeIn delay={0.08}>
          <Card variant="gradient-border" className="p-0">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h3 className="font-semibold text-foreground">Leaderboard preview</h3>
                <p className="mt-0.5 text-xs text-muted">Ranked by virtual backing</p>
              </div>
              <LineChart className="h-5 w-5 text-primary" aria-hidden="true" />
            </div>
            <ol className="divide-y divide-line">
              {leaders.slice(0, 5).map((project, index) => {
                return (
                  <li key={project.id}>
                    <Link href={`/projects/${project.slug}`} className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-surface-raised">
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-surface-raised text-xs font-semibold tabular-nums text-muted">{index + 1}</span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-foreground">{project.title}</span>
                          <span className="mt-0.5 block text-xs text-muted">{project.category} · score {project.score}</span>
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 text-sm font-semibold tabular-nums text-foreground">
                        {formatInr(project.soldUnits * project.unitValuePaise)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </Card>
        </FadeIn>
      </section>
    </div>
  );
}