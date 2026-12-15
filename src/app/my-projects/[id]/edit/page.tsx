import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { ProjectWizard } from "@/components/owner/ProjectWizard";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ProjectDraftSchema, UseOfFundsRowSchema, type ProjectDraftData } from "@/lib/validation/project";
import { getSettingValues } from "@/lib/settings";

export const metadata = { title: "Edit project" };

const useOfFundsSchema = z.array(UseOfFundsRowSchema).max(12);

function initialDraft(project: {
  draftData: string | null;
  title: string;
  tagline: string | null;
  category: string;
  stage: string;
  projectType: string;
  investmentMode: string;
  problem: string;
  solution: string;
  targetUsers: string;
  description: string;
  uniqueValue: string;
  useCases: string;
  risks: string;
  backerPerks: string | null;
  fundingGoalPaise: number;
  unitValuePaise: number;
  proposedUnitValuePaise: number | null;
  totalUnits: number;
  minUnitsPerInvestor: number;
  deadline: Date | null;
  useOfFunds: string;
  timeCommitmentHours: number | null;
  mentorSupportNeeded: string | null;
  professorName: string | null;
  professorRole: string | null;
  professorOrganisation: string | null;
  professorEmail: string | null;
  professorPhone: string | null;
  githubUrl: string | null;
  demoUrl: string | null;
  members: Array<{
    id: string;
    name: string;
    role: string;
    department: string | null;
    rollNumber: string | null;
    email: string | null;
    bio: string;
    idProofFileId: string | null;
  }>;
  milestones: Array<{ id: string; title: string; description: string; targetDate: Date | null; proofFileId: string | null; proofUrl: string | null }>;
  assets: Array<{ fileId: string; kind: string; sortOrder: number }>;
}): ProjectDraftData {
  if (project.draftData) {
    try {
      const parsed = ProjectDraftSchema.safeParse(JSON.parse(project.draftData) as unknown);
      if (parsed.success) {
        return {
          ...parsed.data,
          milestones: parsed.data.milestones?.map((milestone) => ({
            ...milestone,
            proofUrl: milestone.proofUrl?.startsWith("https://") ? milestone.proofUrl : "",
          })),
        };
      }
    } catch {
      // Malformed legacy draft data falls back to the saved project columns.
    }
  }

  let allocations: ProjectDraftData["useOfFunds"] = [];
  try {
    const parsed = useOfFundsSchema.safeParse(JSON.parse(project.useOfFunds) as unknown);
    if (parsed.success) allocations = parsed.data;
  } catch {
    allocations = [];
  }

  const asset = (kind: string, sortOrder = 0) =>
    project.assets.find((item) => item.kind === kind && item.sortOrder === sortOrder)?.fileId ?? "";
  return {
    title: project.title,
    tagline: project.tagline ?? "",
    category: project.category,
    stage: project.stage,
    projectType: project.projectType,
    investmentMode: project.investmentMode,
    problem: project.problem,
    solution: project.solution,
    targetUsers: project.targetUsers,
    description: project.description,
    uniqueValue: project.uniqueValue,
    useCases: project.useCases,
    risks: project.risks,
    backerPerks: project.backerPerks ?? "",
    team: project.members.map((member) => ({
      id: member.id,
      name: member.name,
      role: member.role,
      department: member.department ?? "",
      rollNumber: member.rollNumber ?? "",
      email: member.email ?? "",
      bio: member.bio,
      idProofFileId: member.idProofFileId ?? "",
    })),
    professorName: project.professorName ?? "",
    professorRole: project.professorRole ?? "",
    professorOrganisation: project.professorOrganisation ?? "",
    professorEmail: project.professorEmail ?? "",
    professorPhone: project.professorPhone ?? "",
    facultyLetterFileId: asset("faculty-letter"),
    fundingGoalRupees: String((project.fundingGoalPaise || project.unitValuePaise * project.totalUnits) / 100),
    proposedUnitValueRupees: String((project.proposedUnitValuePaise ?? project.unitValuePaise) / 100),
    totalUnits: String(project.totalUnits),
    minUnitsPerInvestor: String(project.minUnitsPerInvestor),
    deadline: project.deadline?.toISOString().slice(0, 10) ?? "",
    useOfFunds: allocations,
    milestones: project.milestones.map((milestone) => ({
      id: milestone.id,
      title: milestone.title,
      description: milestone.description,
      targetDate: milestone.targetDate?.toISOString().slice(0, 10) ?? "",
      proofFileId: milestone.proofFileId ?? "",
      proofUrl: milestone.proofUrl?.startsWith("https://") ? milestone.proofUrl : "",
    })),
    timeCommitmentHours: String(project.timeCommitmentHours ?? 0),
    mentorSupportNeeded: project.mentorSupportNeeded ?? "",
    coverFileId: asset("cover"),
    galleryFileIds: project.assets.filter((item) => item.kind === "gallery").sort((a, b) => a.sortOrder - b.sortOrder).map((item) => item.fileId),
    projectVideoFileId: asset("demo-video"),
    reportFileId: asset("document", 0),
    pitchFileId: asset("document", 1),
    githubUrl: project.githubUrl ?? "",
    demoUrl: project.demoUrl ?? "",
  };
}

export default async function EditProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  if (!user) redirect("/login");
  if (!user.emailVerifiedAt) redirect("/my-projects");
  const { id } = await params;
  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      members: { orderBy: { id: "asc" } },
      milestones: { orderBy: { sortOrder: "asc" } },
      assets: { orderBy: { sortOrder: "asc" } },
    },
  });
  if (!project || project.ownerId !== user.id) notFound();
  const settings = await getSettingValues();

  return (
    <ProjectWizard
      projectId={project.id}
      initialDraft={initialDraft(project)}
      reviewerNote={project.status === "CHANGES_REQUESTED" ? project.reviewerNote : null}
      categories={settings.categories.split(/\r?\n/).filter(Boolean)}
    />
  );
}
