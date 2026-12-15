import { Skeleton } from "@/components/ui/Skeleton";

function ProjectCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface p-4">
      <Skeleton className="h-36 w-full" />
      <Skeleton className="mt-4 h-4 w-24" />
      <Skeleton className="mt-3 h-6 w-3/4" />
      <Skeleton className="mt-3 h-4 w-full" />
      <Skeleton className="mt-2 h-4 w-5/6" />
      <Skeleton className="mt-5 h-10 w-full" />
    </div>
  );
}

export function ProjectsLoading() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading projects">
      <div><Skeleton className="h-9 w-60" /><Skeleton className="mt-3 h-4 w-80 max-w-full" /></div>
      <Skeleton className="h-14 w-full" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => <ProjectCardSkeleton key={index} />)}
      </div>
    </div>
  );
}

export function ProjectDetailLoading() {
  return (
    <div className="space-y-7" role="status" aria-label="Loading project details">
      <div className="grid gap-5 md:grid-cols-[1.3fr_1fr]">
        <Skeleton className="min-h-64" />
        <div className="space-y-4 rounded-2xl border border-line bg-surface p-6">
          <Skeleton className="h-5 w-32" /><Skeleton className="h-9 w-4/5" />
          <Skeleton className="h-4 w-2/3" /><Skeleton className="mt-8 h-11 w-44" />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-36" />)}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-28" />)}
      </div>
    </div>
  );
}

export function PortfolioLoading() {
  return (
    <div className="space-y-8" role="status" aria-label="Loading portfolio">
      <div><Skeleton className="h-9 w-56" /><Skeleton className="mt-3 h-4 w-52" /></div>
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-28" />)}
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <Skeleton className="h-64" /><Skeleton className="h-64" />
      </div>
      <Skeleton className="h-56" />
    </div>
  );
}

export function HomeLoading() {
  return (
    <div className="space-y-8" role="status" aria-label="Loading dashboard">
      <div><Skeleton className="h-9 w-64" /><Skeleton className="mt-3 h-4 w-80 max-w-full" /></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-28" />)}
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => <ProjectCardSkeleton key={index} />)}
      </div>
    </div>
  );
}