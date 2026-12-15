import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { ProjectReviewForm } from "@/components/admin/ProjectReviewForm";
import { ValuationForm } from "@/components/admin/ValuationForm";
import { getProjectHealthScore, suggestedUnitValuePaise } from "@/lib/valuation";
import { formatInr } from "@/lib/utils";
import { z } from "zod";

export default async function AdminProjectReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  if (!admin) redirect("/login");
  const { id } = await params;
  const parsedId = z.string().min(1).max(128).safeParse(id);
  if (!parsedId.success) notFound();
  const project = await prisma.project.findUnique({
    where: { id: parsedId.data },
    include: {
      owner: { select: { name: true, email: true } },
      members: { include: { idProofFile: { select: { id: true, mimeType: true, sizeBytes: true } } } },
      milestones: { orderBy: { sortOrder: "asc" }, include: { proofFile: { select: { id: true } } } },
      updates: { orderBy: { createdAt: "desc" } },
      assets: { orderBy: [{ kind: "asc" }, { sortOrder: "asc" }], include: { file: { select: { id: true, mimeType: true, sizeBytes: true, isPrivate: true } } } },
      evaluations: { select: { score: true } },
    },
  });
  if (!project) notFound();
  const backerCount = await prisma.holding.count({ where: { projectId: project.id, units: { gt: 0 } } });
  const latestUpdateAt = project.updates[0]?.createdAt ?? null;
  const health = getProjectHealthScore({
    milestones: project.milestones,
    latestUpdateAt,
    backerCount,
    facultyVerified: project.facultyVerified,
    adminScores: project.evaluations.map((item) => item.score),
  });
  const suggested = suggestedUnitValuePaise({
    fundingGoalPaise: project.fundingGoalPaise,
    totalUnits: project.totalUnits,
    proposedUnitValuePaise: project.proposedUnitValuePaise,
  });
  const useOfFunds = (() => {
    try { return JSON.parse(project.useOfFunds) as Array<{ item: string; percent: number }>; }
    catch { return []; }
  })();
  return (
    <div className="space-y-5">
      <header><Link href="/admin/review" className="text-sm text-primary underline">Back to review queue</Link><h1 className="mt-2 text-3xl font-semibold">{project.title}</h1><p className="text-sm text-muted">{project.status} · Owner {project.owner.name} ({project.owner.email})</p></header>
      {project.reviewerNote ? <Card><h2 className="font-semibold">Previous review note</h2><p className="mt-2 text-sm">{project.reviewerNote}</p></Card> : null}
      <Card><h2 className="text-xl font-semibold">Project and funding</h2><dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">{[
        ["Tagline", project.tagline], ["Category / stage / type", `${project.category} / ${project.stage} / ${project.projectType}`], ["Display gradient", project.imageGradient], ["Problem", project.problem], ["Solution", project.solution], ["Target users", project.targetUsers], ["Description", project.description], ["Unique value", project.uniqueValue], ["Use cases", project.useCases], ["Risks", project.risks], ["Perks", project.backerPerks], ["Investment mode", project.investmentMode], ["Mentor support requested", project.mentorSupportNeeded], ["Time commitment hours", project.timeCommitmentHours?.toString()], ["Funding goal", formatInr(project.fundingGoalPaise)], ["Unit value (current / proposed)", `${formatInr(project.unitValuePaise)} / ${project.proposedUnitValuePaise ? formatInr(project.proposedUnitValuePaise) : "not proposed"}`], ["Units / minimum", `${project.totalUnits} / ${project.minUnitsPerInvestor}`], ["Sold units", String(project.soldUnits)], ["Deadline", project.deadline?.toLocaleDateString("en-IN") ?? "Not set"], ["Views", String(project.viewCount)], ["Created / updated", `${project.createdAt.toLocaleString("en-IN")} / ${project.updatedAt.toLocaleString("en-IN")}`], ["Legacy identity proof URL", project.idProofUrl],
      ].map(([label, value]) => <div key={label}><dt className="font-medium text-muted">{label}</dt><dd className="mt-1 whitespace-pre-wrap">{value || "Not provided"}</dd></div>)}</dl>
        <h3 className="mt-5 font-semibold">Use of funds</h3><ul className="mt-2 list-inside list-disc text-sm">{useOfFunds.map((item, index) => <li key={`${item.item}-${index}`}>{item.item}: {item.percent}%</li>)}</ul>
      </Card>
      <Card><h2 className="text-xl font-semibold">Team identity proofs</h2><div className="mt-3 space-y-4">{project.members.map((member) => <article key={member.id} className="border-b border-line pb-3 text-sm"><p className="font-semibold">{member.name} · {member.role}</p><p>Age {member.age ?? "not provided"} · {member.department ?? "Department not provided"} · Roll {member.rollNumber ?? "not provided"} · {member.email ?? "Email not provided"}</p><p>{member.occupation ?? "Occupation not provided"} · {member.highestEducation ?? "Education not provided"} · {member.organisation ?? "Organisation not provided"}</p><p className="text-muted">{member.bio}</p><p>Identity verified: {member.idVerified ? "Yes" : "No"}</p>{member.idProofFile ? <Link className="text-primary underline" href={`/api/files/${member.idProofFile.id}`} target="_blank">Open private ID proof ({member.idProofFile.mimeType}, {member.idProofFile.sizeBytes} bytes)</Link> : member.idProofUrl ? <Link className="text-primary underline" href={member.idProofUrl} target="_blank">Open legacy ID proof</Link> : <p className="text-danger">No identity proof attached</p>}</article>)}</div></Card>
      <Card><h2 className="text-xl font-semibold">Faculty guide and links</h2><p className="mt-2 text-sm">{project.professorName || "Name not provided"} · {project.professorRole || "Role not provided"} · {project.professorOrganisation || "Organisation not provided"}</p><p className="text-sm">Contact: {project.professorEmail || "Email not provided"} · {project.professorPhone || "Phone not provided"}</p><p className="text-sm">Verified: {project.facultyVerified ? "Yes" : "No"} · Assigned faculty: {project.facultyAssigneeId || "Not assigned"}</p><div className="mt-3 flex flex-wrap gap-3">{[
        ["Cover", project.coverImageUrl || project.imageUrl], ["Demo", project.projectVideoUrl || project.demoUrl], ["GitHub", project.githubUrl], ["Report", project.reportUrl], ["Pitch deck", project.pitchUrl],
      ].map(([label, href]) => href ? <Link key={label} href={href} target="_blank" rel="noreferrer" className="text-primary underline">Open {label} in new tab</Link> : null)}</div></Card>
      <Card><h2 className="text-xl font-semibold">Uploaded files</h2>{project.assets.length ? <ul className="mt-3 space-y-2 text-sm">{project.assets.map((asset) => <li key={asset.id}>{asset.kind} · {asset.file.mimeType} · {asset.file.sizeBytes} bytes · {asset.file.isPrivate ? "Private" : "Public"} · <Link href={`/api/files/${asset.file.id}`} target="_blank" className="text-primary underline">Preview</Link></li>)}</ul> : <p className="mt-2 text-sm text-muted">No uploaded files.</p>}</Card>
      <Card><h2 className="text-xl font-semibold">Milestones and updates</h2><ul className="mt-3 space-y-3 text-sm">{project.milestones.map((milestone) => <li key={milestone.id} className="border-b border-line pb-2"><strong>{milestone.title}</strong> · {milestone.targetDate?.toLocaleDateString("en-IN") ?? "No target"} · {milestone.verifiedByAdmin ? "Verified" : milestone.done ? "Done, unverified" : "Planned"}<p>{milestone.description}</p>{milestone.proofFile ? <Link href={`/api/files/${milestone.proofFile.id}`} target="_blank" className="text-primary underline">Open proof</Link> : milestone.proofUrl ? <Link href={milestone.proofUrl} target="_blank" className="text-primary underline">Open proof link</Link> : null}</li>)}</ul><h3 className="mt-5 font-semibold">Latest updates</h3>{project.updates.map((update) => <article key={update.id} className="mt-2 text-sm"><p className="font-medium">{update.title}</p><p>{update.body}</p></article>)}</Card>
      <Card><h2 className="text-xl font-semibold">Valuation panel</h2><p className="mt-2">Health {health.score}/100 · Suggested simulated unit value {formatInr(suggested)} · Current admin value {formatInr(project.unitValuePaise)}</p><ul className="mt-2 grid gap-1 text-sm text-muted sm:grid-cols-2"><li>Milestones {Math.round(health.breakdown.milestoneProgress)}/35</li><li>Update recency {Math.round(health.breakdown.updateRecency)}/20</li><li>Backers {Math.round(health.breakdown.backerCount)}/15</li><li>Faculty {Math.round(health.breakdown.facultyVerification)}/15</li><li>Admin rating {Math.round(health.breakdown.adminRating)}/15</li></ul><div className="mt-4 border-t border-line pt-4"><ValuationForm projectId={project.id} valueRupees={project.unitValuePaise / 100} /></div></Card>
      {["PENDING", "CHANGES_REQUESTED"].includes(project.status) ? <Card><h2 className="text-xl font-semibold">Review decision</h2><p className="my-2 text-sm text-muted">Approval checklist attests the checks above. Decision and reason are recorded in the audit log.</p><ProjectReviewForm projectId={project.id} /></Card> : null}
    </div>
  );
}
