import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { InvestPanel } from "@/components/invest/InvestPanel";
import { formatInr } from "@/lib/utils";
import Link from "next/link";
import { ActionStateForm } from "@/components/ui/ActionStateForm";
import { toggleWatchlistAction } from "@/actions/owner";
import { RichTextLite } from "@/components/projects/RichTextLite";
import { ProjectViewTracker } from "@/components/projects/ProjectViewTracker";
import { ProjectQa } from "@/components/projects/ProjectQa";
import { ShareProjectButton } from "@/components/projects/ShareProjectButton";
import { ParallaxCover } from "@/components/projects/ParallaxCover";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { getProjectHealthScore } from "@/lib/valuation";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { ReportProjectForm } from "@/components/projects/ReportProjectForm";
import { ValueLineChart } from "@/components/charts/LazyCharts";
import Image from "next/image";
import { getPublicImageSource } from "@/lib/public-image";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const project = await prisma.project.findFirst({
    where: { OR: [{ slug: id }, { id }], status: "APPROVED" },
    select: { title: true, tagline: true, description: true, slug: true },
  });
  return {
    title: project?.title ?? "Project",
    description: project?.tagline ?? project?.description.slice(0, 160) ?? "Explore this student-built project on StakeVault. Simulated values only.",
    openGraph: {
      title: project?.title ?? "StakeVault project",
      description: project?.tagline ?? "A student-built project listed on StakeVault.",
      images: [{ url: `/projects/${encodeURIComponent(project?.slug ?? id)}/opengraph-image`, width: 1200, height: 630 }],
      type: "website",
    },
  };
}

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  const identity = await prisma.project.findFirst({
    where: { OR: [{ slug: id }, { id }] },
    select: { id: true, ownerId: true, status: true },
  });
  if (!identity) notFound();
  const viewer = session
    ? await prisma.user.findUnique({
        where: { id: session.id },
          select: { role: true, isActive: true, tokenVersion: true, emailVerifiedAt: true },
      })
    : null;
  const hasValidSession =
    viewer?.isActive && viewer.tokenVersion === session?.tokenVersion;
  const isAdmin = Boolean(hasValidSession && viewer?.role === "ADMIN");
  const isOwner = Boolean(hasValidSession && session?.id === identity.ownerId);
  const canViewPrivate = Boolean(
    isAdmin || isOwner,
  );
  if (identity.status !== "APPROVED" && !isAdmin && !isOwner) {
    notFound();
  }

  const project = await prisma.project.findUnique({
    where: { id: identity.id },
    select: {
      id: true,
      slug: true,
      ownerId: true,
      title: true,
      category: true,
      stage: true,
      status: true,
      problem: true,
      solution: true,
      targetUsers: true,
      description: true,
      uniqueValue: true,
      useCases: true,
      risks: true,
      imageGradient: true,
      imageUrl: true,
      coverImageUrl: true,
      galleryMediaUrls: true,
      projectVideoUrl: true,
      accent: true,
      unitValuePaise: true,
      totalUnits: true,
      soldUnits: true,
      fundingGoalPaise: true,
      deadline: true,
      score: true,
      projectType: true,
      investmentMode: true,
      timeCommitmentHours: true,
      mentorSupportNeeded: true,
      professorName: true,
      professorRole: true,
      professorOrganisation: true,
      facultyVerified: true,
      githubUrl: true,
      demoUrl: true,
      reportUrl: true,
      pitchUrl: true,
      ...(canViewPrivate
        ? { idProofUrl: true, professorEmail: true, professorPhone: true }
        : {}),
      owner: { select: { name: true } },
      members: {
        select: {
          id: true,
          name: true,
          role: true,
          occupation: true,
          highestEducation: true,
          organisation: true,
          bio: true,
          idVerified: true,
          ...(canViewPrivate ? { age: true, idProofUrl: true, idProofFileId: true } : {}),
        },
      },
      milestones: { orderBy: { sortOrder: "asc" } },
      updates: { orderBy: { createdAt: "desc" } },
      performance: { orderBy: { createdAt: "asc" } },
      evaluations: { select: { score: true } },
      timeOffers: { where: { status: "ACCEPTED" }, select: { userId: true } },
      comments: {
        where: { status: "VISIBLE", parentId: null },
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { id: true, name: true } },
          replies: { where: { status: "VISIBLE" }, orderBy: { createdAt: "asc" }, include: { user: { select: { id: true, name: true } } } },
        },
      },
    },
  });
  if (!project) notFound();

  const wallet = session
    ? await prisma.wallet.findUnique({ where: { userId: session.id } })
    : null;
  const holding = hasValidSession && session
    ? await prisma.holding.findUnique({
        where: { userId_projectId: { userId: session.id, projectId: project.id } },
        select: { units: true },
      })
    : null;
  const available = project.totalUnits - project.soldUnits;
  const progress = Math.round((project.soldUnits / project.totalUnits) * 100);
  const doneCount = project.milestones.filter((m: typeof project.milestones[0]) => m.done && m.verifiedByAdmin).length;
  const mentorCount = new Set(project.timeOffers.map((offer) => offer.userId)).size;
  const [backerRows, similarProjects] = await Promise.all([
    prisma.transaction.findMany({
      where: { projectId: project.id, supportType: "MONEY", totalPaise: { gt: 0 } },
      distinct: ["userId"],
      select: { userId: true },
    }),
    prisma.project.findMany({
      where: { status: "APPROVED", category: project.category, id: { not: project.id } },
      include: { owner: { select: { name: true } }, members: { select: { name: true } } },
      orderBy: { score: "desc" },
      take: 3,
    }),
  ]);
  const health = getProjectHealthScore({
    milestones: project.milestones,
    latestUpdateAt: project.updates[0]?.createdAt ?? null,
    backerCount: backerRows.length,
    facultyVerified: project.facultyVerified,
    adminScores: project.evaluations.map((evaluation) => evaluation.score),
  });
  const daysLeft = project.deadline ? Math.ceil((project.deadline.getTime() - new Date().getTime()) / 86_400_000) : null;
  const isWatching = hasValidSession && viewer?.emailVerifiedAt && session
    && viewer.role !== "ADMIN" && viewer.role !== "FACULTY"
    ? Boolean(await prisma.watchlist.findUnique({
        where: { userId_projectId: { userId: session.id, projectId: project.id } },
        select: { id: true },
      }))
    : false;
  const galleryImages = (project.galleryMediaUrls || "")
    .split(",")
    .map((item) => item.trim())
    .map((item) => getPublicImageSource(item))
    .filter((item): item is string => item !== null);
  const coverImage = project.coverImageUrl || project.imageUrl || null;

  return (
    <div className="space-y-8">
      <ProjectViewTracker projectId={project.id} enabled={project.status === "APPROVED" && !isOwner && !isAdmin} />
      <section id="overview" className="grid gap-6 md:grid-cols-[1.4fr_1fr]">
        <ParallaxCover src={coverImage} gradient={project.imageGradient} title={project.title} />
        <Card>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-xs text-violet-700">
              {project.category}
            </span>
            {project.status === "APPROVED" ? (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs text-emerald-700">
                Verified Project
              </span>
            ) : null}
            {project.facultyVerified ? (
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs text-blue-700">
                Faculty guide verified
              </span>
            ) : null}
            {project.members.some((member) => member.idVerified) ? (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs text-emerald-700">Identity verified</span>
            ) : null}
            {hasValidSession && viewer?.emailVerifiedAt && viewer.role !== "ADMIN" && viewer.role !== "FACULTY" && !isOwner ? (
              <ActionStateForm action={toggleWatchlistAction} initialState={{}}>
                <input type="hidden" name="projectId" value={project.id} />
                <Button type="submit" size="sm" variant="secondary">{isWatching ? "Remove from watchlist" : "Add to watchlist"}</Button>
              </ActionStateForm>
            ) : null}
          </div>
          <h1 className="mt-3 text-3xl font-semibold">{project.title}</h1>
          <p className="mt-1 text-sm text-muted">
            {project.owner.name} · {project.stage} · {project.projectType}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button href={`/invest/${project.slug}`}>Invest or Support</Button>
            <Button href="/projects" variant="secondary">
              Explore Projects
            </Button>
            <ShareProjectButton title={project.title} />
          </div>
          <div className="mt-5 flex items-center gap-4 border-t border-line pt-4">
            <ProgressRing value={health.score} label="Project health score" />
            <div className="min-w-0">
              <p className="font-semibold">Health score {health.score}/100</p>
              <details className="mt-1 text-xs text-muted">
                <summary className="cursor-pointer">View score breakdown</summary>
                <ul className="mt-2 space-y-1">
                  <li>Verified milestones: {Math.round(health.breakdown.milestoneProgress)} / 35</li>
                  <li>Update recency: {Math.round(health.breakdown.updateRecency)} / 20</li>
                  <li>Backers: {Math.round(health.breakdown.backerCount)} / 15</li>
                  <li>Faculty verification: {Math.round(health.breakdown.facultyVerification)} / 15</li>
                  <li>Admin rating: {Math.round(health.breakdown.adminRating)} / 15</li>
                </ul>
              </details>
            </div>
            {hasValidSession && viewer?.emailVerifiedAt && !isOwner && viewer.role !== "ADMIN" && viewer.role !== "FACULTY" ? <ReportProjectForm projectId={project.id} /> : null}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
            <div><p className="text-muted">Backers</p><p className="font-semibold">{backerRows.length}</p></div>
            <div><p className="text-muted">Raised (virtual)</p><p className="font-semibold">{formatInr(project.soldUnits * project.unitValuePaise)}</p></div>
            <div><p className="text-muted">Deadline</p><p className="font-semibold">{daysLeft === null ? "Open" : daysLeft <= 0 ? "Closed" : `${daysLeft} days`}</p></div>
          </div>
        </Card>
      </section>

      <nav aria-label="Project sections" className="sticky top-16 z-20 flex gap-2 overflow-x-auto rounded-xl border border-line bg-surface/95 p-2 backdrop-blur-xl">
        {["Overview", "Team", "Milestones", "Updates", "Q&A", "Documents"].map((tab) => (
          <a key={tab} href={`#${tab.toLowerCase().replace(/&/g, "").replace(/\s+/g, "-")}`} className="shrink-0 rounded-full px-3 py-2 text-sm font-medium text-muted hover:bg-surface-raised hover:text-foreground">{tab}</a>
        ))}
      </nav>

      {(project.projectVideoUrl || galleryImages.length > 0) && (
        <section className="grid gap-4 md:grid-cols-2">
          {project.projectVideoUrl ? (
            <Card>
              <h2 className="text-xl font-semibold">Project video</h2>
              <video controls className="mt-3 w-full rounded-xl border border-line bg-black" src={project.projectVideoUrl} />
            </Card>
          ) : null}
          {galleryImages.length > 0 ? (
            <Card>
              <h2 className="text-xl font-semibold">Project gallery</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {galleryImages.map((imageUrl) => (
                  <Image
                    key={imageUrl}
                    src={imageUrl}
                    alt={`${project.title} media`}
                    width={600}
                    height={400}
                    className="h-32 w-full rounded-xl border border-line object-cover"
                  />
                ))}
              </div>
            </Card>
          ) : null}
        </section>
      )}

      <section className="grid gap-4 md:grid-cols-3">
        <Card>
          <h2 className="font-semibold">Problem</h2>
          <p className="mt-2 text-sm text-muted">{project.problem}</p>
        </Card>
        <Card>
          <h2 className="font-semibold">Solution</h2>
          <p className="mt-2 text-sm text-muted">{project.solution}</p>
        </Card>
        <Card>
          <h2 className="font-semibold">Target users</h2>
          <p className="mt-2 text-sm text-muted">{project.targetUsers}</p>
        </Card>
      </section>

      <Card>
        <h2 className="text-xl font-semibold">Project details</h2>
        <p className="mt-3 text-sm leading-6">{project.description}</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <h3 className="font-medium">Unique value</h3>
            <p className="text-sm text-muted">{project.uniqueValue}</p>
          </div>
          <div>
            <h3 className="font-medium">Use cases</h3>
            <p className="text-sm text-muted">{project.useCases}</p>
          </div>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <div>
            <h3 className="font-medium">Investment mode</h3>
            <p className="text-sm text-muted">{project.investmentMode}</p>
          </div>
          <div>
            <h3 className="font-medium">Time commitment</h3>
            <p className="text-sm text-muted">{project.timeCommitmentHours ?? 0} hours/week</p>
          </div>
          <div>
            <h3 className="font-medium">Mentor support needed</h3>
            <p className="text-sm text-muted">{project.mentorSupportNeeded || "Not specified"}</p>
          </div>
        </div>
      </Card>

      <section id="team">
        <h2 className="mb-4 text-xl font-semibold">Team</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {project.members.map((m: typeof project.members[0]) => (
            <Card key={m.id}>
              <p className="font-semibold">{m.name}</p>
              <p className="text-sm text-violet-700">{m.role}</p>
              <div className="mt-2 space-y-1 text-xs text-muted">
                {canViewPrivate && "age" in m && m.age ? <p>Age: {m.age}</p> : null}
                {m.occupation ? <p>Occupation: {m.occupation}</p> : null}
                {m.highestEducation ? <p>Education: {m.highestEducation}</p> : null}
                {m.organisation ? <p>Organisation: {m.organisation}</p> : null}
              </div>
              {m.idVerified ? (
                <p className="mt-3 text-xs font-medium text-emerald-700">Identity verified by admin</p>
              ) : null}
              {canViewPrivate && "idProofFileId" in m && m.idProofFileId ? (
                <a href={`/api/files/${m.idProofFileId}`} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs font-medium text-blue-600 underline">
                  View ID proof
                </a>
              ) : canViewPrivate && "idProofUrl" in m && m.idProofUrl ? (
                <a href={m.idProofUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs font-medium text-blue-600 underline">
                  View legacy ID proof
                </a>
              ) : null}
              <p className="mt-2 text-sm text-muted">{m.bio}</p>
            </Card>
          ))}
        </div>
      </section>

      <Card>
        <h2 className="text-xl font-semibold">Professor / guide details</h2>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <div>
            <p className="text-sm text-muted">Name</p>
            <p className="font-medium">{project.professorName || "Not provided"}</p>
          </div>
          <div>
            <p className="text-sm text-muted">Role</p>
            <p className="font-medium">{project.professorRole || "Not provided"}</p>
          </div>
          <div>
            <p className="text-sm text-muted">Organisation</p>
            <p className="font-medium">{project.professorOrganisation || "Not provided"}</p>
          </div>
          <div>
            <p className="text-sm text-muted">Contact</p>
            <p className="font-medium">
              {canViewPrivate && "professorEmail" in project
                ? project.professorEmail || project.professorPhone || "Not provided"
                : canViewPrivate
                  ? "Not provided"
                  : "Contact details shared privately with administrators"}
            </p>
          </div>
        </div>
      </Card>

      <section id="milestones">
      <Card>
        <h2 className="text-xl font-semibold">Progress</h2>
        <p className="mt-1 text-sm text-muted">
          {doneCount}/{project.milestones.length} milestones complete
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full bg-primary-gradient"
            style={{
              width: `${project.milestones.length ? (doneCount / project.milestones.length) * 100 : 0}%`,
            }}
          />
        </div>
        <ul className="mt-4 space-y-2 text-sm">
          {project.milestones.map((m: typeof project.milestones[0]) => (
            <li key={m.id} className="flex gap-2">
              <span>{m.done && m.verifiedByAdmin ? "●" : "○"}</span>
              <span>
                <strong>{m.title}</strong> — {m.done && m.verifiedByAdmin ? "Verified complete" : m.done ? "Awaiting verification" : "In progress"}
                {m.description ? ` · ${m.description}` : ""}
                {m.targetDate ? ` · Target ${m.targetDate.toLocaleDateString("en-IN")}` : ""}
                {m.done && m.verifiedByAdmin && m.proofUrl?.startsWith("https://") ? <> · <a href={m.proofUrl} target="_blank" rel="noreferrer" className="text-primary underline">View proof</a></> : null}
              </span>
            </li>
          ))}
        </ul>
      </Card>
      </section>
      {mentorCount ? (
        <Card>
          <p className="font-semibold">{mentorCount} mentors helping</p>
        </Card>
      ) : null}

      <Card>
        <h2 className="text-xl font-semibold">Technology</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {["Student-built", project.category, project.stage].map((tag) => (
            <span key={tag} className="rounded-full bg-slate-100 px-3 py-1 text-xs">
              {tag}
            </span>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {project.demoUrl ? (
            <Button href={project.demoUrl} variant="secondary">
              Demo
            </Button>
          ) : null}
          {project.githubUrl ? (
            <Button href={project.githubUrl} variant="secondary">
              GitHub
            </Button>
          ) : null}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card>
            <h2 className="text-xl font-semibold">Performance</h2>
            <p className="text-sm text-muted">Project score {project.score}</p>
            <ValueLineChart data={project.performance} />
            <ul className="mt-4 space-y-2 text-sm">
              {project.performance.map((p: typeof project.performance[0]) => (
                <li key={p.id} className="flex justify-between">
                  <span>{p.label}</span>
                  <span>{formatInr(p.value)}</span>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <h2 className="text-xl font-semibold">Risks</h2>
            <p className="mt-2 text-sm text-muted">{project.risks}</p>
          </Card>
          <section id="documents">
          <Card>
            <h2 className="text-xl font-semibold">Documents</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {project.reportUrl && (
                <li>
                  <Link className="underline" href={project.reportUrl}>
                    Report
                  </Link>
                </li>
              )}
              {project.pitchUrl && (
                <li>
                  <Link className="underline" href={project.pitchUrl}>
                    Pitch deck
                  </Link>
                </li>
              )}
            </ul>
          </Card>
          </section>
          <section id="updates">
          <Card>
            <h2 className="text-xl font-semibold">Updates</h2>
            <ul className="mt-4 space-y-4">
              {project.updates.map((u: typeof project.updates[0]) => (
                <li key={u.id}>
                  <p className="text-xs text-muted">
                    {u.createdAt.toLocaleDateString("en-IN")}
                  </p>
                  <p className="font-medium">{u.title}</p>
                  <RichTextLite body={u.body} />
                </li>
              ))}
            </ul>
          </Card>
          </section>
          <section id="qa">
            <Card>
              <h2 className="mb-4 text-xl font-semibold">Questions &amp; answers</h2>
              <ProjectQa projectId={project.id} comments={project.comments} signedIn={Boolean(hasValidSession && viewer?.emailVerifiedAt)} />
            </Card>
          </section>
          {similarProjects.length ? (
            <section>
              <h2 className="mb-4 text-xl font-semibold">Similar projects</h2>
              <div className="grid gap-4 md:grid-cols-2">{similarProjects.map((similar) => <ProjectCard key={similar.id} project={similar} />)}</div>
            </section>
          ) : null}
        </div>
        <Card className="h-fit lg:sticky lg:top-24">
          <h2 className="font-semibold">Investment</h2>
          <p className="mt-2 text-sm">Unit value {formatInr(project.unitValuePaise)}</p>
          <p className="text-sm text-muted">{available} units available</p>
          <div className="mt-3">
            <div className="mb-1 flex justify-between text-xs text-muted">
              <span>Virtual funding</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full bg-primary-gradient" style={{ width: `${progress}%` }} />
            </div>
          </div>
          {isOwner ? (
            <p className="mt-4 text-sm text-muted">Project owners cannot invest in or watchlist their own project.</p>
          ) : session && hasValidSession && (viewer?.role === "ADMIN" || viewer?.role === "FACULTY") ? (
            <p className="mt-4 text-sm text-muted">Admin and faculty accounts cannot invest.</p>
          ) : session && hasValidSession && wallet ? (
            <div className="mt-4">
              <InvestPanel
                projectId={project.id}
                title={project.title}
                unitValuePaise={project.unitValuePaise}
                availableUnits={available}
                balancePaise={wallet.balancePaise}
                heldUnits={holding?.units ?? 0}
              />
            </div>
          ) : (
            <Button href={`/login?next=/invest/${project.slug}`} className="mt-4 w-full">
              Login to invest virtually
            </Button>
          )}
        </Card>
      </div>
    </div>
  );
}
