import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { FacultyVerifyForm } from "@/components/admin/FacultyVerifyForm";
import { z } from "zod";

export default async function AssignedFacultyProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user || user.role !== "FACULTY" || !user.facultyVerifiedAt) redirect("/home");
  const { id } = await params;
  const parsedId = z.string().min(1).max(128).safeParse(id);
  if (!parsedId.success) notFound();
  const project = await prisma.project.findFirst({
    where: { id: parsedId.data, facultyAssigneeId: user.id },
    include: {
      members: { select: { name: true, role: true, department: true, idVerified: true } },
      milestones: { orderBy: { sortOrder: "asc" }, select: { title: true, description: true, targetDate: true } },
    },
  });
  if (!project) notFound();
  return (
    <div className="space-y-4">
      <Card><h2 className="text-xl font-semibold">{project.title}</h2><p className="mt-2 text-sm text-muted">{project.description}</p><p className="mt-3 text-sm">Guide: {project.professorName || "Not supplied"} · {project.professorOrganisation || "Organisation not supplied"}</p><p className="mt-1 text-sm">Faculty verification {project.facultyVerified ? "complete" : "pending"}</p></Card>
      <Card><h2 className="font-semibold">Team and milestones</h2><ul className="mt-3 space-y-2 text-sm">{project.members.map((member, index) => <li key={`${member.name}-${index}`}>{member.name} · {member.role} · identity {member.idVerified ? "verified" : "not verified"}</li>)}</ul><ul className="mt-4 space-y-2 text-sm">{project.milestones.map((milestone, index) => <li key={`${milestone.title}-${index}`}>{milestone.title}: {milestone.description}</li>)}</ul></Card>
      {!project.facultyVerified ? <Card><h2 className="font-semibold">Faculty verification</h2><p className="my-2 text-sm text-muted">Confirm the listed faculty guide and project affiliation before attesting.</p><FacultyVerifyForm projectId={project.id} /></Card> : null}
    </div>
  );
}
