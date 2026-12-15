"use server";

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { CATEGORIES, STAGES, slugify } from "@/lib/utils";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

const useOfFundsItemSchema = z.object({
  item: z.string().trim().min(1).max(120),
  percent: z.number().int().min(1).max(100),
});

const fileIdSchema = z.string().min(1).max(128);

const projectSchema = z.object({
  title: z.string().min(3, "Title is too short"),
  category: z.enum(CATEGORIES),
  stage: z.enum(STAGES),
  projectType: z.enum(["IDEA", "STARTUP", "RESEARCH", "COMMUNITY", "MVP"]).default("IDEA"),
  investmentMode: z.enum(["MONEY", "TIME", "BOTH"]).default("MONEY"),
  timeCommitmentHours: z.coerce.number().int().min(0).default(0),
  tagline: z.string().trim().max(180).optional().or(z.literal("")),
  fundingGoalRupees: z.coerce.number().positive().max(100_000_000),
  proposedUnitValueRupees: z.coerce.number().positive().max(1_000_000),
  totalUnits: z.coerce.number().int().min(1).max(1_000_000),
  minUnitsPerInvestor: z.coerce.number().int().min(1).max(1_000_000),
  deadline: z.coerce.date(),
  useOfFunds: z.string().trim().min(2).max(5000),
  backerPerks: z.string().trim().max(3000).optional().or(z.literal("")),
  mentorSupportNeeded: z.string().min(4, "Mention the kind of mentor support needed").optional().or(z.literal("")),
  coverFileId: fileIdSchema.optional(),
  galleryFileIds: z.array(fileIdSchema).max(8),
  projectVideoFileId: fileIdSchema.optional(),
  reportFileId: fileIdSchema.optional(),
  pitchFileId: fileIdSchema.optional(),
  facultyLetterFileId: fileIdSchema.optional(),
  teamIdProofFileIds: z.array(fileIdSchema).max(10),
  problem: z.string().min(12, "Describe the problem"),
  solution: z.string().min(12, "Describe the solution"),
  targetUsers: z.string().min(8, "Who is this for?"),
  description: z.string().min(20, "Add a longer description"),
  uniqueValue: z.string().min(8),
  useCases: z.string().min(8),
  risks: z.string().min(8),
  professorName: z.string().optional(),
  professorRole: z.string().optional(),
  professorOrganisation: z.string().optional(),
  professorEmail: z.string().optional(),
  professorPhone: z.string().optional(),
  githubUrl: z.string().optional(),
  demoUrl: z.string().optional(),
  reportUrl: z.string().optional(),
  pitchUrl: z.string().optional(),
  team: z.string().min(3, "Add at least one teammate").max(12000),
}).superRefine((value, context) => {
  if (value.minUnitsPerInvestor > value.totalUnits) {
    context.addIssue({ code: "custom", path: ["minUnitsPerInvestor"], message: "Minimum units cannot exceed total units." });
  }
  const teamLines = value.team.split("\n").map((line) => line.trim()).filter(Boolean);
  if (value.teamIdProofFileIds.length && value.teamIdProofFileIds.length !== teamLines.length) {
    context.addIssue({ code: "custom", path: ["teamIdProofFileIds"], message: "Upload one ID proof per team member, in team-row order." });
  }
  let allocations: unknown;
  try {
    allocations = JSON.parse(value.useOfFunds);
  } catch {
    context.addIssue({ code: "custom", path: ["useOfFunds"], message: "Use of funds must be valid JSON." });
    return;
  }
  const parsedAllocations = z.array(useOfFundsItemSchema).min(1).max(12).safeParse(allocations);
  if (!parsedAllocations.success) {
    context.addIssue({ code: "custom", path: ["useOfFunds"], message: "Use of funds must be an array of item/percent entries." });
    return;
  }
  const totalPercent = parsedAllocations.data.reduce((sum, entry) => sum + entry.percent, 0);
  if (totalPercent !== 100) {
    context.addIssue({ code: "custom", path: ["useOfFunds"], message: "Use-of-funds percentages must total 100." });
  }
});

export type OwnerState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
};

const projectIdSchema = z.string().min(1).max(128);
const projectUpdateSchema = z.object({
  description: z.string().trim().min(20).max(5000),
  uniqueValue: z.string().trim().min(8).max(2000),
  useCases: z.string().trim().min(8).max(2000),
  risks: z.string().trim().min(8).max(2000),
  githubUrl: z.string().trim().max(2048).url().or(z.literal("")),
  demoUrl: z.string().trim().max(2048).url().or(z.literal("")),
  reportUrl: z.string().trim().max(2048).url().or(z.literal("")),
  pitchUrl: z.string().trim().max(2048).url().or(z.literal("")),
});

export async function submitProjectAction(
  _prev: OwnerState,
  formData: FormData,
): Promise<OwnerState> {
  const user = await requireUser();
  if (!user) return { error: "Please log in." };
  if (!user.emailVerifiedAt) return { error: "Verify your email before submitting a project." };

  const parsed = projectSchema.safeParse({
    title: formData.get("title"),
    category: formData.get("category"),
    stage: formData.get("stage"),
    projectType: formData.get("projectType") || "IDEA",
    investmentMode: formData.get("investmentMode") || "MONEY",
    timeCommitmentHours: Number(formData.get("timeCommitmentHours") || 0),
    tagline: String(formData.get("tagline") || ""),
    fundingGoalRupees: formData.get("fundingGoalRupees"),
    proposedUnitValueRupees: formData.get("proposedUnitValueRupees"),
    totalUnits: formData.get("totalUnits"),
    minUnitsPerInvestor: formData.get("minUnitsPerInvestor"),
    deadline: formData.get("deadline"),
    useOfFunds: formData.get("useOfFunds"),
    backerPerks: String(formData.get("backerPerks") || ""),
    mentorSupportNeeded: formData.get("mentorSupportNeeded") || "",
    coverFileId: String(formData.get("coverFileId") || "") || undefined,
    galleryFileIds: formData.getAll("galleryFileIds").map(String),
    projectVideoFileId: String(formData.get("projectVideoFileId") || "") || undefined,
    reportFileId: String(formData.get("reportFileId") || "") || undefined,
    pitchFileId: String(formData.get("pitchFileId") || "") || undefined,
    facultyLetterFileId: String(formData.get("facultyLetterFileId") || "") || undefined,
    teamIdProofFileIds: formData.getAll("teamIdProofFileIds").map(String),
    problem: formData.get("problem"),
    solution: formData.get("solution"),
    targetUsers: formData.get("targetUsers"),
    description: formData.get("description"),
    uniqueValue: formData.get("uniqueValue"),
    useCases: formData.get("useCases"),
    risks: formData.get("risks"),
    professorName: formData.get("professorName") || undefined,
    professorRole: formData.get("professorRole") || undefined,
    professorOrganisation: formData.get("professorOrganisation") || undefined,
    professorEmail: formData.get("professorEmail") || undefined,
    professorPhone: formData.get("professorPhone") || undefined,
    githubUrl: String(formData.get("githubUrl") || "") || undefined,
    demoUrl: String(formData.get("demoUrl") || "") || undefined,
    reportUrl: String(formData.get("reportUrl") || "") || undefined,
    pitchUrl: String(formData.get("pitchUrl") || "") || undefined,
    team: formData.get("team"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0])] = issue.message;
    }
    return { fieldErrors };
  }

  const teamRows = parsed.data.team
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const expectedFiles = [
    ...(parsed.data.coverFileId ? [{ id: parsed.data.coverFileId, kind: "cover" }] : []),
    ...parsed.data.galleryFileIds.map((id) => ({ id, kind: "gallery" })),
    ...(parsed.data.projectVideoFileId ? [{ id: parsed.data.projectVideoFileId, kind: "demo-video" }] : []),
    ...(parsed.data.reportFileId ? [{ id: parsed.data.reportFileId, kind: "document" }] : []),
    ...(parsed.data.pitchFileId ? [{ id: parsed.data.pitchFileId, kind: "document" }] : []),
    ...(parsed.data.facultyLetterFileId ? [{ id: parsed.data.facultyLetterFileId, kind: "faculty-letter" }] : []),
    ...parsed.data.teamIdProofFileIds.map((id) => ({ id, kind: "id-proof" })),
  ];
  const uniqueFileIds = [...new Set(expectedFiles.map((file) => file.id))];
  if (uniqueFileIds.length !== expectedFiles.length) {
    return { error: "A file can only be attached once to a project." };
  }
  const fileRecords = uniqueFileIds.length
    ? await prisma.file.findMany({
        where: { id: { in: uniqueFileIds }, ownerId: user.id },
        select: { id: true, kind: true },
      })
    : [];
  if (fileRecords.length !== uniqueFileIds.length || expectedFiles.some((expected) => fileRecords.find((file) => file.id === expected.id)?.kind !== expected.kind)) {
    return { error: "One or more uploaded files are invalid or do not belong to your account." };
  }

  const base = slugify(parsed.data.title);
  let slug = base;
  let n = 1;
  while (await prisma.project.findUnique({ where: { slug } })) {
    slug = `${base}-${n++}`;
  }

  const team = teamRows.map((line, index) => {
      const [name, role, ageText, occupation, highestEducation, organisation, department, rollNumber, email, ...rest] = line
        .split("|")
        .map((s) => s.trim());

      return {
        name: name || "Team member",
        role: role || "Contributor",
        age: ageText && /^\d+$/.test(ageText) ? Number(ageText) : undefined,
        occupation: occupation || null,
        highestEducation: highestEducation || null,
        organisation: organisation || null,
        department: department || null,
        rollNumber: rollNumber || null,
        email: email || null,
        ...(parsed.data.teamIdProofFileIds[index]
          ? { idProofFile: { connect: { id: parsed.data.teamIdProofFileIds[index] } } }
          : {}),
        bio: rest.join(" ") || "Student builder on this project.",
      };
    });

  const useOfFunds = z.array(useOfFundsItemSchema).parse(JSON.parse(parsed.data.useOfFunds));
  const galleryMediaUrls = parsed.data.galleryFileIds.map((id) => `/api/files/${id}`).join(",");
  const projectAssets: { id: string; kind: string; sortOrder: number }[] = [
    ...(parsed.data.coverFileId ? [{ id: parsed.data.coverFileId, kind: "cover", sortOrder: 0 }] : []),
    ...parsed.data.galleryFileIds.map((id, sortOrder) => ({ id, kind: "gallery", sortOrder })),
    ...(parsed.data.projectVideoFileId ? [{ id: parsed.data.projectVideoFileId, kind: "demo-video", sortOrder: 0 }] : []),
    ...(parsed.data.reportFileId ? [{ id: parsed.data.reportFileId, kind: "document", sortOrder: 0 }] : []),
    ...(parsed.data.pitchFileId ? [{ id: parsed.data.pitchFileId, kind: "document", sortOrder: 1 }] : []),
    ...(parsed.data.facultyLetterFileId ? [{ id: parsed.data.facultyLetterFileId, kind: "faculty-letter", sortOrder: 0 }] : []),
  ];

  const project = await prisma.project.create({
    data: {
      slug,
      ownerId: user.id,
      title: parsed.data.title,
      category: parsed.data.category,
      stage: parsed.data.stage,
      status: "PENDING",
      projectType: parsed.data.projectType,
      investmentMode: parsed.data.investmentMode,
      timeCommitmentHours: parsed.data.timeCommitmentHours,
      tagline: parsed.data.tagline || null,
      fundingGoalPaise: Math.round(parsed.data.fundingGoalRupees * 100),
      proposedUnitValuePaise: Math.round(parsed.data.proposedUnitValueRupees * 100),
      minUnitsPerInvestor: parsed.data.minUnitsPerInvestor,
      deadline: parsed.data.deadline,
      useOfFunds: JSON.stringify(useOfFunds),
      backerPerks: parsed.data.backerPerks || null,
      mentorSupportNeeded: parsed.data.mentorSupportNeeded || null,
      problem: parsed.data.problem,
      solution: parsed.data.solution,
      targetUsers: parsed.data.targetUsers,
      description: parsed.data.description,
      uniqueValue: parsed.data.uniqueValue,
      useCases: parsed.data.useCases,
      risks: parsed.data.risks,
      coverImageUrl: parsed.data.coverFileId ? `/api/files/${parsed.data.coverFileId}` : null,
      galleryMediaUrls: galleryMediaUrls || null,
      projectVideoUrl: parsed.data.projectVideoFileId ? `/api/files/${parsed.data.projectVideoFileId}` : null,
      reportUrl: parsed.data.reportFileId ? `/api/files/${parsed.data.reportFileId}` : null,
      pitchUrl: parsed.data.pitchFileId ? `/api/files/${parsed.data.pitchFileId}` : null,
      professorName: parsed.data.professorName || null,
      professorRole: parsed.data.professorRole || null,
      professorOrganisation: parsed.data.professorOrganisation || null,
      professorEmail: parsed.data.professorEmail || null,
      professorPhone: parsed.data.professorPhone || null,
      githubUrl: parsed.data.githubUrl,
      demoUrl: parsed.data.demoUrl,
      imageGradient: "linear-gradient(135deg,#6D48FF,#3B82F6)",
      accent: "#6D48FF",
      unitValuePaise: 0,
      totalUnits: parsed.data.totalUnits,
      soldUnits: 0,
      score: 0,
      members: { create: team },
      assets: {
        create: projectAssets.map(({ id, kind, sortOrder }) => ({
          kind,
          sortOrder,
          file: { connect: { id } },
        })),
      },
      milestones: {
        create: [
          {
            title: "Proposal submitted",
            description: "Project entered StakeVault review.",
            done: true,
            sortOrder: 0,
          },
          {
            title: "Prototype milestone",
            description: "Show a working demo to reviewers.",
            done: false,
            sortOrder: 1,
          },
        ],
      },
      performance: {
        create: [{ label: "Listed", value: 10000 }],
      },
    },
  });

  await prisma.notification.create({
    data: {
      userId: user.id,
      title: "Project submitted",
      body: `${project.title} is waiting for admin review.`,
    },
  });

  revalidatePath("/my-projects");
  redirect(`/my-projects?created=${project.id}`);
}

export async function updateProjectAction(
  projectId: string,
  previousState: OwnerState,
  formData: FormData,
): Promise<OwnerState> {
  void previousState;
  const user = await requireUser();
  if (!user) return { error: "Please log in." };
  if (!user.emailVerifiedAt) return { error: "Verify your email before updating a project." };
  const parsedId = projectIdSchema.safeParse(projectId);
  const input = projectUpdateSchema.safeParse({
    description: formData.get("description"),
    uniqueValue: formData.get("uniqueValue"),
    useCases: formData.get("useCases"),
    risks: formData.get("risks"),
    githubUrl: String(formData.get("githubUrl") || ""),
    demoUrl: String(formData.get("demoUrl") || ""),
    reportUrl: String(formData.get("reportUrl") || ""),
    pitchUrl: String(formData.get("pitchUrl") || ""),
  });
  if (!parsedId.success || !input.success) {
    return { error: input.success ? "Invalid project." : input.error.issues[0]?.message ?? "Invalid project details." };
  }
  const project = await prisma.project.findUnique({ where: { id: parsedId.data } });
  if (!project || project.ownerId !== user.id) return { error: "Not allowed." };

  try {
    await prisma.project.update({
      where: { id: parsedId.data },
      data: {
        description: input.data.description,
        uniqueValue: input.data.uniqueValue,
        useCases: input.data.useCases,
        risks: input.data.risks,
        githubUrl: input.data.githubUrl || null,
        demoUrl: input.data.demoUrl || null,
        reportUrl: input.data.reportUrl || null,
        pitchUrl: input.data.pitchUrl || null,
      },
    });
  } catch {
    return { error: "Could not update this project." };
  }
  revalidatePath("/my-projects");
  revalidatePath(`/projects/${project.slug}`);
  return { success: "Project details updated." };
}

export async function addMilestoneAction(
  projectId: string,
  previousState: OwnerState,
  formData: FormData,
): Promise<OwnerState> {
  void previousState;
  const user = await requireUser();
  if (!user) return { error: "Please log in." };
  if (!user.emailVerifiedAt) return { error: "Verify your email before updating a project." };
  const parsedId = projectIdSchema.safeParse(projectId);
  const input = z.object({
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().max(2000),
  }).safeParse({
    title: formData.get("title"),
    description: String(formData.get("description") || ""),
  });
  if (!parsedId.success || !input.success) return { error: "Enter valid milestone details." };
  const project = await prisma.project.findUnique({ where: { id: parsedId.data } });
  if (!project || project.ownerId !== user.id) return { error: "Not allowed." };
  const count = await prisma.milestone.count({ where: { projectId: parsedId.data } });
  try {
    await prisma.milestone.create({
      data: { projectId: parsedId.data, ...input.data, sortOrder: count },
    });
  } catch {
    return { error: "Could not add the milestone." };
  }
  revalidatePath("/my-projects");
  return { success: "Milestone added." };
}

export async function toggleMilestoneAction(
  milestoneId: string,
  previousState: OwnerState,
  formData: FormData,
): Promise<OwnerState> {
  void previousState;
  const user = await requireUser();
  if (!user) return { error: "Please log in." };
  if (!user.emailVerifiedAt) return { error: "Verify your email before updating a project." };
  const parsedId = projectIdSchema.safeParse(milestoneId);
  const input = z.object({
    intent: z.enum(["complete", "reopen"]),
    proofUrl: z.string().trim().max(2048).url().refine((value) => value.startsWith("https://")).or(z.literal("")),
    proofFileId: z.string().trim().max(128),
  }).safeParse({
    intent: formData.get("intent"),
    proofUrl: String(formData.get("proofUrl") || ""),
    proofFileId: String(formData.get("proofFileId") || ""),
  });
  if (!parsedId.success || !input.success) return { error: "Add a valid milestone proof link or file." };
  const milestone = await prisma.milestone.findUnique({
    where: { id: parsedId.data },
    select: {
      id: true,
      done: true,
      project: { select: { ownerId: true, slug: true } },
    },
  });
  if (!milestone || milestone.project.ownerId !== user.id) {
    return { error: "Not allowed." };
  }
  const nextDone = input.data.intent === "complete";
  if (nextDone && !input.data.proofUrl && !input.data.proofFileId) {
    return { error: "Add a proof link or upload a proof file before completing this milestone." };
  }
  if (nextDone && input.data.proofFileId) {
    const file = await prisma.file.findFirst({
      where: { id: input.data.proofFileId, ownerId: user.id, kind: "document" },
      select: { id: true },
    });
    if (!file) return { error: "Choose a valid proof file uploaded to your account." };
  }
  try {
    const updated = await prisma.milestone.updateMany({
      where: { id: parsedId.data, done: milestone.done },
      data: {
        done: nextDone,
        completedAt: nextDone ? new Date() : null,
        proofUrl: nextDone ? input.data.proofUrl || null : null,
        proofFileId: nextDone ? input.data.proofFileId || null : null,
        verifiedByAdmin: false,
      },
    });
    if (updated.count !== 1) return { error: "This milestone changed. Refresh and try again." };
  } catch {
    return { error: "Could not update the milestone." };
  }
  revalidatePath("/admin");
  revalidatePath("/home");
  revalidatePath("/my-projects");
  revalidatePath(`/projects/${milestone.project.slug}`);
  return { success: "Milestone updated." };
}

export async function publishUpdateAction(
  projectId: string,
  previousState: OwnerState,
  formData: FormData,
): Promise<OwnerState> {
  void previousState;
  const user = await requireUser();
  if (!user) return { error: "Please log in." };
  if (!user.emailVerifiedAt) return { error: "Verify your email before updating a project." };
  const parsedId = projectIdSchema.safeParse(projectId);
  const input = z.object({
    title: z.string().trim().min(1).max(120),
    body: z.string().trim().min(1).max(5000),
  }).safeParse({ title: formData.get("title"), body: formData.get("body") });
  if (!parsedId.success || !input.success) return { error: "Enter a valid update title and body." };
  const project = await prisma.project.findUnique({ where: { id: parsedId.data } });
  if (!project || project.ownerId !== user.id) return { error: "Not allowed." };
  try {
    await prisma.$transaction(async (tx) => {
      await tx.projectUpdate.create({ data: { projectId: parsedId.data, ...input.data } });
      const [backers, watchers] = await Promise.all([
        tx.transaction.findMany({ where: { projectId: parsedId.data }, select: { userId: true } }),
        tx.watchlist.findMany({ where: { projectId: parsedId.data }, select: { userId: true } }),
      ]);
      const recipientIds = [...new Set([...backers, ...watchers]
        .map((entry) => entry.userId)
        .filter((id) => id !== user.id))];
      if (recipientIds.length) {
        await tx.notification.createMany({
          data: recipientIds.map((userId) => ({
            userId,
            title: `Project update: ${project.title}`,
            body: input.data.title,
          })),
        });
      }
    });
  } catch {
    return { error: "Could not publish the update." };
  }
  revalidatePath("/my-projects");
  revalidatePath(`/projects/${project.slug}`);
  return { success: "Project update published." };
}

export async function toggleWatchlistAction(
  _previousState: OwnerState,
  formData: FormData,
): Promise<OwnerState> {
  const user = await requireUser();
  if (!user) return { error: "Please log in to manage your watchlist." };
  if (!user.emailVerifiedAt) return { error: "Verify your email before adding projects to your watchlist." };
  if (user.role === "ADMIN" || user.role === "FACULTY") return { error: "Administrative and faculty accounts cannot use participant watchlists." };
  const parsed = projectIdSchema.safeParse(formData.get("projectId"));
  if (!parsed.success) return { error: "Invalid project." };

  const project = await prisma.project.findUnique({
    where: { id: parsed.data },
    select: { id: true, slug: true, ownerId: true, status: true },
  });
  if (!project || project.status !== "APPROVED") return { error: "This project is not available to watch." };
  if (project.ownerId === user.id) return { error: "You cannot watchlist your own project." };

  try {
    const current = await prisma.watchlist.findUnique({
      where: { userId_projectId: { userId: user.id, projectId: project.id } },
      select: { id: true },
    });
    if (current) {
      await prisma.watchlist.delete({ where: { id: current.id } });
      revalidatePath(`/projects/${project.slug}`);
      revalidatePath("/my-projects");
      return { success: "Removed from your watchlist." };
    }
    await prisma.watchlist.create({ data: { userId: user.id, projectId: project.id } });
  } catch {
    return { error: "Could not update your watchlist. Refresh and try again." };
  }
  revalidatePath(`/projects/${project.slug}`);
  revalidatePath("/my-projects");
  return { success: "Added to your watchlist." };
}

export async function respondToTimeOfferAction(
  offerId: string,
  _previousState: OwnerState,
  formData: FormData,
): Promise<OwnerState> {
  const user = await requireUser();
  if (!user) return { error: "Please log in." };
  if (!user.emailVerifiedAt) return { error: "Verify your email before responding to offers." };
  const parsedId = projectIdSchema.safeParse(offerId);
  const input = z.object({
    status: z.enum(["ACCEPTED", "DECLINED"]),
    message: z.string().trim().max(500),
  }).safeParse({
    status: formData.get("status"),
    message: String(formData.get("message") || ""),
  });
  if (!parsedId.success || !input.success) return { error: "Invalid offer response." };

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      const offer = await tx.timeOffer.findUnique({
        where: { id: parsedId.data },
        include: { project: { select: { ownerId: true, slug: true, title: true } } },
      });
      if (!offer || offer.project.ownerId !== user.id) return null;
      const changed = await tx.timeOffer.updateMany({
        where: { id: offer.id, status: "PENDING" },
        data: {
          status: input.data.status,
          responseMessage: input.data.message || null,
          respondedAt: new Date(),
        },
      });
      if (changed.count !== 1) return null;
      await tx.notification.create({
        data: {
          userId: offer.userId,
          title: `Mentor offer ${input.data.status.toLowerCase()}`,
          body: `Your offer to help ${offer.project.title} was ${input.data.status.toLowerCase()}.`,
        },
      });
      return { slug: offer.project.slug };
    });
    if (!outcome) return { error: "This offer is no longer available." };
    revalidatePath("/my-projects");
    revalidatePath(`/projects/${outcome.slug}`);
    return { success: `Offer ${input.data.status.toLowerCase()}.` };
  } catch {
    return { error: "Could not respond to this offer." };
  }
}
