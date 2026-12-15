import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

export const metadata = { title: "Faculty verification" };

export default async function FacultyPage() {
  const user = await requireUser();
  if (!user || user.role !== "FACULTY" || !user.facultyVerifiedAt) redirect("/home");
  const projects = await prisma.project.findMany({
    where: { facultyAssigneeId: user.id, status: { in: ["PENDING", "CHANGES_REQUESTED", "APPROVED"] } },
    select: { id: true, slug: true, title: true, category: true, status: true, facultyVerified: true, professorName: true },
    orderBy: { updatedAt: "desc" },
  });
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Faculty verification is advisory and does not replace administrator review.</p>
      {projects.length ? projects.map((project) => (
        <Card key={project.id} className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-semibold">{project.title}</h2><p className="text-sm text-muted">{project.category} · {project.status} · Guide {project.professorName || "not provided"} · {project.facultyVerified ? "Verified" : "Awaiting verification"}</p></div>
          <Button href={`/faculty/projects/${project.id}`} variant="secondary">Review assignment</Button>
        </Card>
      )) : <Card>No projects are assigned to you.</Card>}
    </div>
  );
}
