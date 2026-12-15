import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { AnimatedProgress } from "@/components/motion";
import { formatInr, formatPct } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { WatchlistToggle } from "@/components/projects/WatchlistToggle";
import Image from "next/image";
import { getPublicImageSource } from "@/lib/public-image";

export type ProjectCardData = {
  id: string;
  slug: string;
  title: string;
  category: string;
  stage: string;
  problem: string;
  solution: string;
  imageGradient: string;
  imageUrl?: string | null;
  coverImageUrl?: string | null;
  score: number;
  unitValuePaise: number;
  soldUnits: number;
  totalUnits: number;
  owner: { name: string };
  members?: { name: string }[];
  daysLeft?: number | null;
  backers?: number;
  isWatching?: boolean;
  canWatchlist?: boolean;
  healthScore?: number;
};

export function ProjectCard({
  project,
  compareSelected = false,
  onCompareToggle,
}: {
  project: ProjectCardData;
  compareSelected?: boolean;
  onCompareToggle?: () => void;
}) {
  const progress = project.totalUnits > 0 ? Math.min(100, Math.round((project.soldUnits / project.totalUnits) * 100)) : 0;
  const coverImage = project.coverImageUrl || project.imageUrl || "";
  const imageSource = getPublicImageSource(coverImage);

  return (
    <article className="h-full overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition-shadow hover:shadow-xl hover:shadow-indigo-950/20">
      <div className="relative">
      <div className="relative h-36 w-full" style={{ background: imageSource ? undefined : project.imageGradient }} aria-hidden={!imageSource}>
        {imageSource ? <Image src={imageSource} alt="" fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" /> : null}
      </div>
      {project.canWatchlist ? <div className="absolute right-3 top-3"><WatchlistToggle projectId={project.id} initialWatching={project.isWatching ?? false} /></div> : null}
      <div className="absolute bottom-3 right-3"><ProgressRing value={progress} label={`${project.title} funding progress`} size={64} /></div>
      </div>
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="brand">
            {project.category}
          </Badge>
          <Badge variant="neutral">
            {project.stage}
          </Badge>
        </div>
        <h3 className="text-lg font-semibold tracking-tight text-foreground">{project.title}</h3>
        <p className="line-clamp-2 text-sm text-muted">
          {project.problem} {project.solution}
        </p>
        <p className="text-xs text-muted">
          {project.owner.name}
          {project.members?.length
            ? ` · ${project.members.map((m) => m.name).slice(0, 2).join(", ")}`
            : ""}
        </p>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted">
            Health <strong className="text-foreground">{project.healthScore ?? project.score}</strong>
          </span>
          <span className="font-medium text-primary">
            Unit {formatInr(project.unitValuePaise)}
          </span>
        </div>
        <div className="flex flex-wrap justify-between gap-2 text-xs text-muted">
          <span>{project.backers ?? 0} backers</span>
          <span>{project.daysLeft === null || project.daysLeft === undefined ? "No deadline" : project.daysLeft <= 0 ? "Deadline passed" : `${project.daysLeft} days left`}</span>
        </div>
        <div>
          <div className="mb-1 flex justify-between text-xs text-muted">
            <span>Virtual funding</span>
            <span>{progress}%</span>
          </div>
          <AnimatedProgress value={progress} />
        </div>
        <Button href={`/projects/${project.slug}`} className="w-full">
          View Project
        </Button>
        {onCompareToggle ? (
          <button
            type="button"
            aria-pressed={compareSelected}
            onClick={onCompareToggle}
            className="min-h-11 w-full rounded-xl border border-line px-3 py-2 text-sm font-medium text-foreground hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {compareSelected ? "Remove from compare" : "Compare"}
          </button>
        ) : null}
      </div>
    </article>
  );
}

export function PnlText({ invested, current }: { invested: number; current: number }) {
  const pnl = current - invested;
  const pct = invested === 0 ? 0 : (pnl / invested) * 100;
  const up = pnl >= 0;
  return (
    <span className={cn("font-medium", up ? "text-emerald-700" : "text-rose-700")}>
      {up ? "Gain " : "Loss "}
      {formatInr(Math.abs(pnl))} ({formatPct(pct)})
    </span>
  );
}
