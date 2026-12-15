import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { ReportModerationForm } from "@/components/admin/AdminGovernanceForms";
import { Button } from "@/components/ui/Button";

export const metadata = { title: "Moderation reports" };

export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<{ type?: string; page?: string }> }) {
  const admin = await requireAdmin();
  if (!admin) redirect("/login");
  const params = await searchParams;
  const page = Math.max(1, Math.min(1000, Number.parseInt(params.page || "1", 10) || 1));
  const targetType = ["COMMENT", "PROJECT"].includes(params.type || "") ? params.type : undefined;
  const where = { status: "OPEN", ...(targetType ? { targetType } : {}) };
  const [reports, total] = await Promise.all([
    prisma.report.findMany({
      where, include: { reporter: { select: { name: true } } },
      orderBy: { createdAt: "asc" }, skip: (page - 1) * 30, take: 30,
    }),
    prisma.report.count({ where }),
  ]);
  const commentIds = reports.filter((report) => report.targetType === "COMMENT").map((report) => report.targetId);
  const projectIds = reports.filter((report) => report.targetType === "PROJECT").map((report) => report.targetId);
  const [comments, projects] = await Promise.all([
    commentIds.length ? prisma.comment.findMany({ where: { id: { in: commentIds } }, select: { id: true, body: true, status: true, project: { select: { title: true, slug: true } } } }) : [],
    projectIds.length ? prisma.project.findMany({ where: { id: { in: projectIds } }, select: { id: true, title: true, status: true, owner: { select: { name: true } } } }) : [],
  ]);
  const commentById = new Map(comments.map((comment) => [comment.id, comment]));
  const projectById = new Map(projects.map((project) => [project.id, project]));
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-3xl font-semibold">Reports</h1><p className="text-sm text-muted">Moderate reported comments and projects. Every decision is audited.</p></div><Button href="/api/admin/export/projects" variant="secondary">Export projects</Button></header>
      <nav className="flex gap-3 text-sm"><Link href="/admin/reports" className="text-primary underline">All</Link><Link href="/admin/reports?type=COMMENT" className="text-primary underline">Comments</Link><Link href="/admin/reports?type=PROJECT" className="text-primary underline">Projects</Link></nav>
      {reports.map((report) => {
        const comment = report.targetType === "COMMENT" ? commentById.get(report.targetId) : undefined;
        const project = report.targetType === "PROJECT" ? projectById.get(report.targetId) : undefined;
        return <Card key={report.id} className="space-y-3">
          <p className="text-xs text-muted">{report.targetType} · {report.reporter.name} · {report.createdAt.toLocaleString("en-IN")}</p>
          <p className="text-sm"><strong>Reason:</strong> {report.reason}</p>
          {comment ? <><p className="whitespace-pre-wrap text-sm">{comment.body}</p><p className="text-xs text-muted">Project: {comment.project.title} · {comment.status}</p><Link className="text-sm text-primary underline" href={`/projects/${comment.project.slug}#qa`} target="_blank">Open discussion</Link></> : null}
          {project ? <><p className="text-sm">{project.title} · Owner {project.owner.name} · {project.status}</p><Link className="text-sm text-primary underline" href={`/admin/review/${project.id}`}>Open project review</Link></> : null}
          {!comment && !project ? <p className="text-sm text-muted">The reported target no longer exists.</p> : null}
          <ReportModerationForm reportId={report.id} targetType={report.targetType} />
        </Card>;
      })}
      {!reports.length ? <Card>No open reports.</Card> : null}
      <nav className="flex items-center justify-between text-sm"><Link href={`/admin/reports?${new URLSearchParams({ ...(targetType ? { type: targetType } : {}), page: String(Math.max(1, page - 1)) })}`} className="text-primary underline">Previous</Link><span>Page {page} of {Math.max(1, Math.ceil(total / 30))}</span><Link href={`/admin/reports?${new URLSearchParams({ ...(targetType ? { type: targetType } : {}), page: String(Math.min(Math.max(1, Math.ceil(total / 30)), page + 1)) })}`} className="text-primary underline">Next</Link></nav>
    </div>
  );
}
