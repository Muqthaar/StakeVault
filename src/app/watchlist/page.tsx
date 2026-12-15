import { redirect } from "next/navigation";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { Card } from "@/components/ui/Card";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Watchlist", robots: { index: false, follow: false } };

export default async function WatchlistPage() {
  const user = await requireUser();
  if (!user) redirect("/login");
  const entries = await prisma.watchlist.findMany({
    where: { userId: user.id, project: { status: "APPROVED" } },
    include: { project: { include: { owner: { select: { name: true } }, members: { select: { name: true } } } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-5">
      <header><h1 className="text-3xl font-semibold">Watchlist</h1><p className="text-sm text-muted">Projects you’re following. Simulated values only.</p></header>
      {entries.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{entries.map(({ project }) => <ProjectCard key={project.id} project={{ ...project, canWatchlist: true, isWatching: true }} />)}</div> : <Card><p className="font-semibold">No watched projects yet</p><p className="mt-1 text-sm text-muted">Star a project in Explore to save it here.</p></Card>}
    </div>
  );
}
