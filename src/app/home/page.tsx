import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { PnlText } from "@/components/projects/ProjectCard";
import { formatInr } from "@/lib/utils";
import Link from "next/link";
import { ResendVerificationForm } from "@/components/auth/AuthForms";
import { executeDuePledges } from "@/lib/pledges";

export const metadata = { title: "Home", robots: { index: false, follow: false } };

export default async function HomeDashboard() {
  const user = await requireUser();
  if (!user) redirect("/login");
  if (user.emailVerifiedAt) await executeDuePledges(user.id);

  const [featured, top, recent, holdings, watchlist] = await Promise.all([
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
      orderBy: { updatedAt: "desc" },
      take: 6,
    }),
    prisma.project.findMany({
      where: { status: "APPROVED" },
      select: {
        id: true, slug: true, title: true, score: true,
        unitValuePaise: true, soldUnits: true, totalUnits: true,
      },
      orderBy: { score: "desc" },
      take: 3,
    }),
    prisma.transaction.findMany({
      where: { userId: user.id },
      select: {
        id: true, units: true, totalPaise: true, createdAt: true,
        project: { select: { title: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
    prisma.holding.findMany({
      where: { userId: user.id },
      select: {
        units: true, investedPaise: true,
        project: { select: { unitValuePaise: true } },
      },
    }),
    prisma.watchlist.findMany({ where: { userId: user.id }, include: { project: { select: { id: true, category: true } } } }),
  ]);

  const invested = holdings.reduce((s: number, h: typeof holdings[0]) => s + h.investedPaise, 0);
  const current = holdings.reduce(
    (s: number, h: typeof holdings[0]) => s + h.units * h.project.unitValuePaise,
    0,
  );
  const watchedProjectIds = watchlist.map((item) => item.projectId);
  const watchedCategories = [...new Set(watchlist.map((item) => item.project.category))];
  const recommendations = watchedCategories.length
    ? await prisma.project.findMany({
        where: {
          status: "APPROVED",
          category: { in: watchedCategories },
          ...(watchedProjectIds.length ? { id: { notIn: watchedProjectIds } } : {}),
          ownerId: { not: user.id },
        },
        select: {
          id: true, slug: true, title: true, category: true, stage: true,
          problem: true, solution: true, imageGradient: true, imageUrl: true,
          coverImageUrl: true, score: true, unitValuePaise: true,
          soldUnits: true, totalUnits: true,
          owner: { select: { name: true } },
          members: { select: { name: true } },
        },
        orderBy: { score: "desc" },
        take: 3,
      })
    : [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold">Hello, {user.name.split(" ")[0]}</h1>
        <p className="text-sm text-muted">
          {user.role === "EXPERT"
            ? "Your expert desk for mentoring, funding guidance, and workshops."
            : "Your academic virtual investment workspace."}
        </p>
      </div>

      {!user.emailVerifiedAt ? (
        <Card className="border-amber-300 bg-amber-50">
          <p className="font-semibold">Verify your email to unlock member actions</p>
          <p className="mt-1 text-sm text-muted">
            Your virtual wallet and project browsing are available now. Investing and project submissions unlock after verification.
          </p>
          <p className="mt-2 text-sm text-muted">
            Use the verification link sent to your email. If it is missing, request another below.
          </p>
          <ResendVerificationForm />
        </Card>
      ) : null}

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <p className="text-sm text-muted">Virtual Balance</p>
          <p className="mt-2 text-2xl font-semibold">
            {formatInr(user.wallet?.balancePaise ?? 0)}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-muted">Invested value</p>
          <p className="mt-2 text-2xl font-semibold">{formatInr(invested)}</p>
        </Card>
        <Card>
          <p className="text-sm text-muted">Current value</p>
          <p className="mt-2 text-2xl font-semibold">{formatInr(current)}</p>
        </Card>
        <Card>
          <p className="text-sm text-muted">P&amp;L</p>
          <div className="mt-2 text-lg">
            <PnlText invested={invested} current={current} />
          </div>
        </Card>
      </div>

      <div className="flex flex-wrap gap-3">
        {user.role === "EXPERT" ? (
          <>
            <Button href="/experts">Expert Directory</Button>
            <Button href="/projects" variant="secondary">Browse Projects</Button>
            <Button href="/my-projects" variant="secondary">Manage Mentoring</Button>
          </>
        ) : (
          <>
            <Button href="/projects">Explore Projects</Button>
            <Button href="/portfolio" variant="secondary">My Portfolio</Button>
            <Button href="/my-projects" variant="secondary">Submit a Project</Button>
          </>
        )}
      </div>

      <section>
        <h2 className="mb-4 text-xl font-semibold">Featured projects</h2>
        <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
          {featured.slice(0, 3).map((p: typeof featured[0]) => (
            <div key={p.id} className="min-w-[260px] md:min-w-0">
              <ProjectCard project={p} />
            </div>
          ))}
        </div>
      </section>

      {recommendations.length ? (
        <section>
          <h2 className="mb-1 text-xl font-semibold">Because you watch {watchlist[0]?.project.category}</h2>
          <p className="mb-4 text-sm text-muted">More projects in categories from your watchlist.</p>
          <div className="grid gap-4 md:grid-cols-3">{recommendations.map((project) => <ProjectCard key={project.id} project={project} />)}</div>
        </section>
      ) : null}

      <section>
        <h2 className="mb-4 text-xl font-semibold">Top projects</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {top.map((p: typeof top[0]) => (
            <Card key={p.id}>
              <p className="font-semibold">{p.title}</p>
              <p className="text-sm text-muted">
                Score {p.score} · {formatInr(p.unitValuePaise)} ·{" "}
                {Math.round((p.soldUnits / p.totalUnits) * 100)}% progress
              </p>
              <Link href={`/projects/${p.slug}`} className="mt-3 inline-block text-sm font-medium">
                View Project
              </Link>
            </Card>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold">Recent investments</h2>
        {recent.length === 0 ? (
          <Card>
            <p className="text-sm text-muted">No investments yet.</p>
            <Button href="/projects" className="mt-3">
              Explore Projects
            </Button>
          </Card>
        ) : (
          <div className="space-y-2">
            {recent.map((t: typeof recent[0]) => (
              <Card key={t.id} className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{t.project.title}</p>
                  <p className="text-sm text-muted">
                    {t.units} units · {formatInr(t.totalPaise)}
                  </p>
                </div>
                <span className="text-xs text-muted">
                  {t.createdAt.toLocaleDateString("en-IN")}
                </span>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
