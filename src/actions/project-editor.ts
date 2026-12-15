"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireVerifiedUser } from "@/lib/auth";
import { CATEGORIES, INVESTMENT_MODES, PROJECT_TYPES, STAGES, slugify } from "@/lib/utils";
import { getSettingValues } from "@/lib/settings";
import {
  ProjectDraftSchema,
  ProjectWizardSchema,
  type ProjectDraftData,
} from "@/lib/validation/project";

export type ProjectEditorState = {
  error?: string;
  success?: string;
  projectId?: string;
  status?: string;
  fieldErrors?: Record<string, string>;
};

class EditorInputError extends Error {}

function toFieldErrors(error: z.ZodError) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    fieldErrors[key] ??= issue.message;
  }
  return fieldErrors;
}

function draftNumber(value: string | number | undefined, fallback: number) {
  if (value === undefined || value === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function draftPaise(value: string | number | undefined, fallbackPaise: number) {
  if (value === undefined || value === "") return fallbackPaise;
  const rupees = Number(value);
  return Number.isFinite(rupees) ? Math.round(rupees * 100) : fallbackPaise;
}

function safeOption<const T extends readonly string[]>(value: string | undefined, options: T, fallback: string): T[number] {
  const selected = options.find((option) => option === value)
    ?? options.find((option) => option === fallback)
    ?? options[0];
  if (selected === undefined) throw new Error("At least one option is required.");
  return selected;
}

function storedUseOfFunds(value: string | null | undefined) {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed as ProjectDraftData["useOfFunds"] : [];
  } catch {
    return [];
  }
}

async function persistProjectDraft(
  userId: string,
  projectId: string | null,
  draft: ProjectDraftData,
  submit: boolean,
): Promise<{ projectId: string; status: string; title: string }> {
  const savedSettings = await getSettingValues();
  const configuredCategories = savedSettings.categories.split(/\r?\n/).map((category) => category.trim()).filter(Boolean);
  const requestHeaders = await headers();
  const ip = (
    requestHeaders.get("x-real-ip") ??
    requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    ""
  ).slice(0, 128);

  return prisma.$transaction(async (tx) => {
    const existing = projectId
      ? await tx.project.findUnique({
          where: { id: projectId },
          include: { members: true, milestones: true, assets: true },
        })
      : null;
    if (projectId && (!existing || existing.ownerId !== userId)) {
      throw new EditorInputError("This project is not available to your account.");
    }
    if (existing && !["DRAFT", "CHANGES_REQUESTED", "APPROVED", "PENDING"].includes(existing.status)) {
      throw new EditorInputError("This project can no longer be edited.");
    }

    const teamRows = draft.team ?? existing?.members.map((member) => ({
      id: member.id,
      name: member.name,
      role: member.role,
      department: member.department ?? "",
      rollNumber: member.rollNumber ?? "",
      email: member.email ?? "",
      bio: member.bio,
      idProofFileId: member.idProofFileId ?? "",
    })) ?? [];
    const milestoneRows = draft.milestones ?? existing?.milestones.map((milestone) => ({
      id: milestone.id,
      title: milestone.title,
      description: milestone.description,
      targetDate: milestone.targetDate?.toISOString().slice(0, 10) ?? "",
      proofFileId: milestone.proofFileId ?? "",
      proofUrl: milestone.proofUrl ?? "",
    })) ?? [];
    const assetByKind = (kind: string) => existing?.assets.find((asset) => asset.kind === kind)?.fileId ?? "";
    const coverFileId = draft.coverFileId ?? assetByKind("cover");
    const galleryFileIds = draft.galleryFileIds ?? existing?.assets.filter((asset) => asset.kind === "gallery").sort((a, b) => a.sortOrder - b.sortOrder).map((asset) => asset.fileId) ?? [];
    const projectVideoFileId = draft.projectVideoFileId ?? assetByKind("demo-video");
    const reportFileId = draft.reportFileId ?? existing?.assets.find((asset) => asset.kind === "document" && asset.sortOrder === 0)?.fileId ?? "";
    const pitchFileId = draft.pitchFileId ?? existing?.assets.find((asset) => asset.kind === "document" && asset.sortOrder === 1)?.fileId ?? "";
    const facultyLetterFileId = draft.facultyLetterFileId ?? assetByKind("faculty-letter");
    const teamProofIds = teamRows.map((member) => member.idProofFileId ?? "").filter(Boolean);

    const fileExpectations = [
      ...(coverFileId ? [{ id: coverFileId, kind: "cover" }] : []),
      ...galleryFileIds.map((id) => ({ id, kind: "gallery" })),
      ...(projectVideoFileId ? [{ id: projectVideoFileId, kind: "demo-video" }] : []),
      ...(reportFileId ? [{ id: reportFileId, kind: "document" }] : []),
      ...(pitchFileId ? [{ id: pitchFileId, kind: "document" }] : []),
      ...(facultyLetterFileId ? [{ id: facultyLetterFileId, kind: "faculty-letter" }] : []),
      ...teamProofIds.map((id) => ({ id, kind: "id-proof" })),
      ...milestoneRows
        .map((milestone) => milestone.proofFileId ?? "")
        .filter(Boolean)
        .map((id) => ({ id, kind: "document" })),
    ];
    const fileIds = [...new Set(fileExpectations.map((file) => file.id))];
    if (fileIds.length !== fileExpectations.length) throw new EditorInputError("A file can only be attached once.");
    if (fileIds.length) {
      const files = await tx.file.findMany({ where: { id: { in: fileIds }, ownerId: userId }, select: { id: true, kind: true } });
      if (files.length !== fileIds.length || fileExpectations.some((expected) => files.find((file) => file.id === expected.id)?.kind !== expected.kind)) {
        throw new EditorInputError("An uploaded file is missing, invalid, or belongs to another account.");
      }
      const attachedElsewhere = await tx.projectAsset.findMany({
        where: { fileId: { in: fileIds }, ...(existing ? { projectId: { not: existing.id } } : {}) },
        select: { fileId: true },
      });
      if (attachedElsewhere.length) throw new EditorInputError("A file is already attached to another project.");
    }

    const fallbackTitle = existing?.title ?? "Untitled project";
    const title = draft.title ?? fallbackTitle;
    const category = safeOption(draft.category, configuredCategories.length ? configuredCategories : CATEGORIES, existing?.category ?? "Other");
    const stage = safeOption(draft.stage, STAGES, existing?.stage ?? "Idea");
    const projectType = safeOption(draft.projectType, PROJECT_TYPES, existing?.projectType ?? "IDEA");
    const investmentMode = safeOption(draft.investmentMode, INVESTMENT_MODES, existing?.investmentMode ?? "MONEY");
    const deadline = draft.deadline
      ? new Date(`${draft.deadline}T23:59:59.999Z`)
      : existing?.deadline ?? null;
    const allocations = draft.useOfFunds ?? storedUseOfFunds(existing?.useOfFunds);
    const fundingGoalPaise = draftPaise(draft.fundingGoalRupees, existing?.fundingGoalPaise ?? 0);
    const proposedUnitValuePaise = draftPaise(draft.proposedUnitValueRupees, existing?.proposedUnitValuePaise ?? 0);
    const totalUnits = Math.round(draftNumber(draft.totalUnits, existing?.totalUnits ?? 1000));
    const minUnitsPerInvestor = Math.round(draftNumber(draft.minUnitsPerInvestor, existing?.minUnitsPerInvestor ?? 1));
    const completeTeam = teamRows.filter((member) => (member.name ?? "").trim().length >= 2 && (member.role ?? "").trim().length >= 2);
    const keyFieldsChanged = Boolean(existing && existing.status === "APPROVED" && (
      existing.fundingGoalPaise !== fundingGoalPaise ||
      (existing.proposedUnitValuePaise ?? existing.unitValuePaise) !== proposedUnitValuePaise ||
      JSON.stringify(existing.members.map(({ name, role, department, rollNumber, email, idProofFileId }) => ({ name, role, department, rollNumber, email, idProofFileId }))
        .sort((a, b) => a.name.localeCompare(b.name))) !==
        JSON.stringify(completeTeam.map(({ name, role, department, rollNumber, email, idProofFileId }) => ({ name, role, department, rollNumber, email, idProofFileId }))
          .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""))) ||
      existing.professorName !== (draft.professorName ?? existing.professorName) ||
      existing.professorRole !== (draft.professorRole ?? existing.professorRole) ||
      existing.professorOrganisation !== (draft.professorOrganisation ?? existing.professorOrganisation) ||
      existing.professorEmail !== (draft.professorEmail ?? existing.professorEmail) ||
      existing.professorPhone !== (draft.professorPhone ?? existing.professorPhone) ||
      assetByKind("faculty-letter") !== facultyLetterFileId
    ));

    let nextStatus = existing?.status ?? (submit ? "PENDING" : "DRAFT");
    if (existing?.status === "APPROVED" && keyFieldsChanged) nextStatus = "PENDING";
    if (submit && (existing?.status === "DRAFT" || existing?.status === "CHANGES_REQUESTED")) nextStatus = "PENDING";
    const shouldAudit = submit || keyFieldsChanged;

    const fields = {
      title,
      category,
      stage,
      projectType,
      investmentMode,
      tagline: draft.tagline ?? existing?.tagline ?? null,
      problem: draft.problem ?? existing?.problem ?? "Draft project story pending.",
      solution: draft.solution ?? existing?.solution ?? "Draft project story pending.",
      targetUsers: draft.targetUsers ?? existing?.targetUsers ?? "Draft target users pending.",
      description: draft.description ?? existing?.description ?? "Draft project details pending.",
      uniqueValue: draft.uniqueValue ?? existing?.uniqueValue ?? "Draft value pending.",
      useCases: draft.useCases ?? existing?.useCases ?? "Draft use cases pending.",
      risks: draft.risks ?? existing?.risks ?? "Draft risks pending.",
      fundingGoalPaise,
      proposedUnitValuePaise,
      totalUnits,
      minUnitsPerInvestor,
      deadline,
      useOfFunds: JSON.stringify(allocations),
      backerPerks: draft.backerPerks ?? existing?.backerPerks ?? null,
      mentorSupportNeeded: draft.mentorSupportNeeded ?? existing?.mentorSupportNeeded ?? null,
      timeCommitmentHours: Math.round(draftNumber(draft.timeCommitmentHours, existing?.timeCommitmentHours ?? 0)),
      professorName: draft.professorName ?? existing?.professorName ?? null,
      professorRole: draft.professorRole ?? existing?.professorRole ?? null,
      professorOrganisation: draft.professorOrganisation ?? existing?.professorOrganisation ?? null,
      professorEmail: draft.professorEmail ?? existing?.professorEmail ?? null,
      professorPhone: draft.professorPhone ?? existing?.professorPhone ?? null,
      coverImageUrl: coverFileId ? `/api/files/${coverFileId}` : null,
      galleryMediaUrls: galleryFileIds.map((id) => `/api/files/${id}`).join(",") || null,
      projectVideoUrl: projectVideoFileId ? `/api/files/${projectVideoFileId}` : null,
      reportUrl: reportFileId ? `/api/files/${reportFileId}` : null,
      pitchUrl: pitchFileId ? `/api/files/${pitchFileId}` : null,
      githubUrl: draft.githubUrl ?? existing?.githubUrl ?? null,
      demoUrl: draft.demoUrl ?? existing?.demoUrl ?? null,
      status: nextStatus,
      reviewerNote: submit && existing?.status === "CHANGES_REQUESTED" ? null : existing?.reviewerNote ?? null,
      draftData: JSON.stringify(draft),
    };

    let project: { id: string; slug: string; ownerId: string };
    if (existing) {
      project = await tx.project.update({ where: { id: existing.id }, data: fields, select: { id: true, slug: true, ownerId: true } });
    } else {
      const slugBase = slugify(title) || `draft-${randomUUID().slice(0, 8)}`;
      let slug = slugBase;
      let suffix = 1;
      while (await tx.project.findUnique({ where: { slug }, select: { id: true } })) slug = `${slugBase}-${suffix++}`;
      project = await tx.project.create({
        data: {
          ...fields,
          slug,
          ownerId: userId,
          status: submit ? "PENDING" : "DRAFT",
          unitValuePaise: 0,
          score: 0,
          imageGradient: "linear-gradient(135deg,#6366F1,#14B8A6)",
          accent: "#6366F1",
        },
        select: { id: true, slug: true, ownerId: true },
      });
      if (submit) nextStatus = "PENDING";
    }

    if (draft.team !== undefined) {
      const keptIds: string[] = [];
      for (const member of completeTeam) {
        const existingMember = member.id ? existing?.members.find((candidate) => candidate.id === member.id) : undefined;
        const memberData = {
          name: member.name!.trim(),
          role: member.role!.trim(),
          department: member.department || null,
          rollNumber: member.rollNumber || null,
          email: member.email || null,
          bio: member.bio || "Project team member.",
          idProofFileId: member.idProofFileId || null,
        };
        if (existingMember) {
          const saved = await tx.projectMember.update({ where: { id: existingMember.id }, data: memberData, select: { id: true } });
          keptIds.push(saved.id);
        } else {
          const candidateId = member.id && /^[A-Za-z0-9_-]{8,128}$/.test(member.id) ? member.id : undefined;
          const collision = candidateId ? await tx.projectMember.findUnique({ where: { id: candidateId }, select: { id: true } }) : null;
          const saved = await tx.projectMember.create({
            data: { ...(candidateId && !collision ? { id: candidateId } : {}), projectId: project.id, ...memberData },
            select: { id: true },
          });
          keptIds.push(saved.id);
        }
      }
      await tx.projectMember.deleteMany({
        where: { projectId: project.id, ...(keptIds.length ? { id: { notIn: keptIds } } : {}) },
      });
    }

    if (draft.milestones !== undefined) {
      const keptIds: string[] = [];
      for (const [index, milestone] of draft.milestones.entries()) {
        const titleValue = (milestone.title ?? "").trim();
        const existingMilestone = milestone.id ? existing?.milestones.find((candidate) => candidate.id === milestone.id) : undefined;
        if (titleValue.length < 2) {
          if (existingMilestone) keptIds.push(existingMilestone.id);
          continue;
        }
        const targetDate = milestone.targetDate && /^\d{4}-\d{2}-\d{2}$/.test(milestone.targetDate)
          ? new Date(`${milestone.targetDate}T00:00:00.000Z`)
          : null;
        const proofFileId = milestone.proofFileId || null;
        const proofUrl = milestone.proofUrl?.startsWith("https://") ? milestone.proofUrl : null;
        if (existingMilestone) {
          const definitionChanged =
            existingMilestone.title !== titleValue ||
            existingMilestone.description !== (milestone.description ?? "") ||
            existingMilestone.targetDate?.toISOString().slice(0, 10) !== (targetDate?.toISOString().slice(0, 10) ?? null) ||
            existingMilestone.proofFileId !== proofFileId ||
            existingMilestone.proofUrl !== proofUrl;
          const saved = await tx.milestone.update({
            where: { id: existingMilestone.id },
            data: {
              title: titleValue,
              description: milestone.description ?? "",
              targetDate,
              proofFileId,
              proofUrl,
              ...(definitionChanged ? { done: false, completedAt: null, verifiedByAdmin: false } : {}),
            },
            select: { id: true },
          });
          keptIds.push(saved.id);
        } else {
          const candidateId = milestone.id && /^[A-Za-z0-9_-]{8,128}$/.test(milestone.id) ? milestone.id : undefined;
          const collision = candidateId ? await tx.milestone.findUnique({ where: { id: candidateId }, select: { id: true } }) : null;
          const saved = await tx.milestone.create({
            data: {
              ...(candidateId && !collision ? { id: candidateId } : {}),
              projectId: project.id,
              title: titleValue,
              description: milestone.description ?? "",
              sortOrder: index,
              targetDate,
              proofFileId,
              proofUrl,
            },
            select: { id: true },
          });
          keptIds.push(saved.id);
        }
      }
      await tx.milestone.deleteMany({
        where: { projectId: project.id, ...(keptIds.length ? { id: { notIn: keptIds } } : {}) },
      });
    }

    const assets = [
      ...(coverFileId ? [{ fileId: coverFileId, kind: "cover", sortOrder: 0 }] : []),
      ...galleryFileIds.map((fileId, sortOrder) => ({ fileId, kind: "gallery", sortOrder })),
      ...(projectVideoFileId ? [{ fileId: projectVideoFileId, kind: "demo-video", sortOrder: 0 }] : []),
      ...(reportFileId ? [{ fileId: reportFileId, kind: "document", sortOrder: 0 }] : []),
      ...(pitchFileId ? [{ fileId: pitchFileId, kind: "document", sortOrder: 1 }] : []),
      ...(facultyLetterFileId ? [{ fileId: facultyLetterFileId, kind: "faculty-letter", sortOrder: 0 }] : []),
      ...teamProofIds.map((fileId) => ({ fileId, kind: "team-id-proof", sortOrder: 0 })),
    ];
    await tx.projectAsset.deleteMany({ where: { projectId: project.id } });
    if (assets.length) {
      await tx.projectAsset.createMany({ data: assets.map((asset) => ({ projectId: project.id, ...asset })) });
    }

    if (shouldAudit) {
      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: submit ? (existing?.status === "CHANGES_REQUESTED" ? "PROJECT_RESUBMITTED" : "PROJECT_SUBMITTED") : "PROJECT_KEY_FIELDS_CHANGED",
          targetType: "PROJECT",
          targetId: project.id,
          before: JSON.stringify(existing ? { status: existing.status, fundingGoalPaise: existing.fundingGoalPaise, proposedUnitValuePaise: existing.proposedUnitValuePaise } : null),
          after: JSON.stringify({ status: nextStatus, fundingGoalPaise, proposedUnitValuePaise }),
          ip: ip || null,
        },
      });
    }

    return { projectId: project.id, status: nextStatus, title };
  });
}

export async function saveProjectDraftAction(projectIdInput: unknown, draftInput: unknown): Promise<ProjectEditorState> {
  const user = await requireVerifiedUser();
  if (!user) return { error: "Sign in and verify your email before editing a project." };
  const parsedId = z.string().min(1).max(128).nullable().safeParse(projectIdInput);
  const parsedDraft = ProjectDraftSchema.safeParse(draftInput);
  if (!parsedId.success || !parsedDraft.success) {
    return { error: "Draft data is invalid.", fieldErrors: parsedDraft.success ? undefined : toFieldErrors(parsedDraft.error) };
  }
  try {
    const saved = await persistProjectDraft(user.id, parsedId.data, parsedDraft.data, false);
    revalidatePath("/my-projects");
    revalidatePath("/admin");
    return { success: "Draft saved.", projectId: saved.projectId, status: saved.status };
  } catch (error) {
    return { error: error instanceof EditorInputError ? error.message : "Could not save this draft." };
  }
}

export async function submitProjectDraftAction(projectIdInput: unknown, draftInput: unknown): Promise<ProjectEditorState> {
  const user = await requireVerifiedUser();
  if (!user) return { error: "Sign in and verify your email before submitting a project." };
  const parsedId = z.string().min(1).max(128).nullable().safeParse(projectIdInput);
  const parsedDraft = ProjectWizardSchema.safeParse(draftInput);
  if (!parsedId.success || !parsedDraft.success) {
    return { error: "Complete the highlighted fields before submitting.", fieldErrors: parsedDraft.success ? undefined : toFieldErrors(parsedDraft.error) };
  }
  try {
    const saved = await persistProjectDraft(user.id, parsedId.data, parsedDraft.data, true);
    await prisma.notification.create({
      data: {
        userId: user.id,
        title: "Project submitted",
        body: `${saved.title} is waiting for admin review.`,
      },
    });
    revalidatePath("/my-projects");
    revalidatePath("/admin");
    return { success: "Project submitted for review.", projectId: saved.projectId, status: saved.status };
  } catch (error) {
    return { error: error instanceof EditorInputError ? error.message : "Could not submit this project." };
  }
}