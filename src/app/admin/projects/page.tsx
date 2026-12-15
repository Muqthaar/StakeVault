import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ActionStateForm } from "@/components/ui/ActionStateForm";
import { reopenProject, suspendProject } from "@/actions/admin";
import { FacultyAssignmentForm } from "@/components/admin/AdminGovernanceForms";

export const metadata = { title: "Project management" };

export default async function AdminProjectsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  const admin = await requireAdmin();
  if (!admin) redirect("/login");
  const params = await searchParams;
  const page = Math.max(1, Math.min(1000, Number.parseInt(params.page || "1", 10) || 1));
  const status = ["DRAFT", "PENDING", "CHANGES_REQUESTED", "APPROVED", "FUNDING_CLOSED", "COMPLETED", "REJECTED", "SUSPENDED"].includes(params.status || "") ? params.status : undefined;
  const where = {
    ...(status ? { status } : {}),
    ...(params.q?.trim() ? { title: { contains: params.q.trim().slice(0, 80) } } : {}),
  };
  const [projects, total, faculty] = await Promise.all([
    prisma.project.findMany({
      where,
      select: {
        id: true, title: true, slug: true, category: true, status: true, soldUnits: true, updatedAt: true, facultyAssigneeId: true,
        owner: { select: { name: true } },
        _count: { select: { holdings: true, watchlist: true } },
      },
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * 25,
      take: 25,
    }),
    prisma.project.count({ where }),
    prisma.user.findMany({ where: { role: "FACULTY", facultyVerifiedAt: { not: null }, isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / 25));
  function pageHref(nextPage: number) {
    const query = new URLSearchParams();
    if (params.q) query.set("q", params.q);
    if (status) query.set("status", status);
    query.set("page", String(nextPage));
    return `/admin/projects?${query.toString()}`;
  }
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-3xl font-semibold">Projects</h1><p className="text-sm text-muted">Search, filter, review status, and faculty assignments.</p></div><Button href="/api/admin/export/projects" variant="secondary">Export CSV</Button></header>
      <form className="flex flex-wrap gap-2"><input name="q" defaultValue={params.q} placeholder="Search title" className="rounded-xl border border-line bg-background px-3 py-2" /><select name="status" defaultValue={status ?? ""} className="rounded-xl border border-line bg-background px-3 py-2"><option value="">All statuses</option>{["DRAFT", "PENDING", "CHANGES_REQUESTED", "APPROVED", "FUNDING_CLOSED", "COMPLETED", "REJECTED", "SUSPENDED"].map((value) => <option key={value}>{value}</option>)}</select><Button type="submit" size="sm">Filter</Button></form>
      {projects.map((project) => <Card key={project.id} className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-semibold"><a href={`/admin/review/${project.id}`} className="hover:underline">{project.title}</a></h2><p className="text-sm text-muted">{project.owner.name} · {project.category} · {project.status}</p><p className="text-xs text-muted">{project.soldUnits} units sold · {project._count.holdings} holders · {project._count.watchlist} watchers</p></div><div className="flex gap-2">
          {project.status === "SUSPENDED" ? <ActionStateForm action={reopenProject.bind(null, project.id)} initialState={{}}><input type="hidden" name="intent" value="reopen" /><Button type="submit" size="sm" variant="secondary">Reopen</Button></ActionStateForm> : <ActionStateForm action={suspendProject.bind(null, project.id)} initialState={{}}><input type="hidden" name="intent" value="suspend" /><label className="mr-2 text-xs"><input type="checkbox" name="refundAll" value="true" className="mr-1" />Refund all holders at average price</label><label className="mr-2 text-xs"><input type="checkbox" name="refundConfirmed" value="true" className="mr-1" />Confirm refunds</label><Button type="submit" size="sm" variant="danger">Suspend</Button></ActionStateForm>}
        </div></div>
        <FacultyAssignmentForm projectId={project.id} faculty={faculty} />
      </Card>)}
      {!projects.length ? <Card>No projects match these filters.</Card> : null}
      <nav aria-label="Project pages" className="flex items-center justify-between"><a aria-disabled={page <= 1} href={pageHref(Math.max(1, page - 1))} className="text-sm text-primary underline">Previous</a><span className="text-sm text-muted">Page {page} / {pages}</span><a aria-disabled={page >= pages} href={pageHref(Math.min(pages, page + 1))} className="text-sm text-primary underline">Next</a></nav>
    </div>
  );
}
