"use server";

import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { applyWalletChange, InsufficientWalletFundsError } from "@/lib/ledger";
import { formatInr } from "@/lib/utils";
import { requireUser } from "@/lib/auth";

export type AdminActionState = { error?: string; success?: string };

const mentorIdSchema = z.string().min(1);
const projectIdSchema = z.string().min(1).max(128);
const reviewChecklistSchema = z.object({
  identityProofs: z.literal("true"),
  facultyGuide: z.literal("true"),
  originalContent: z.literal("true"),
  realisticMilestones: z.literal("true"),
  reasonableFunding: z.literal("true"),
  workingLinks: z.literal("true"),
});

export async function reviewProjectAction(
  _state: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Admin access required." };
  const parsed = z.object({
    projectId: projectIdSchema,
    decision: z.enum(["approve", "reject", "changes"]),
    reason: z.string().trim().max(1000),
  }).safeParse({
    projectId: formData.get("projectId"),
    decision: formData.get("decision"),
    reason: String(formData.get("reason") ?? ""),
  });
  if (!parsed.success) return { error: "Invalid review decision." };
  if (parsed.data.decision !== "approve" && parsed.data.reason.length < 20) {
    return { error: "Rejection and change requests require a reason of at least 20 characters." };
  }
  if (parsed.data.decision === "approve") {
    const checklist = reviewChecklistSchema.safeParse({
      identityProofs: formData.get("identityProofs"),
      facultyGuide: formData.get("facultyGuide"),
      originalContent: formData.get("originalContent"),
      realisticMilestones: formData.get("realisticMilestones"),
      reasonableFunding: formData.get("reasonableFunding"),
      workingLinks: formData.get("workingLinks"),
    });
    if (!checklist.success) return { error: "Complete every review checklist item before approval." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const project = await tx.project.findUnique({
        where: { id: parsed.data.projectId },
        select: { id: true, ownerId: true, title: true, slug: true, status: true, unitValuePaise: true, proposedUnitValuePaise: true },
      });
      if (!project || !["PENDING", "CHANGES_REQUESTED"].includes(project.status)) {
        throw new Error("This project is no longer waiting for review.");
      }
      const status = parsed.data.decision === "approve" ? "APPROVED" : parsed.data.decision === "reject" ? "REJECTED" : "CHANGES_REQUESTED";
      const unitValuePaise = parsed.data.decision === "approve"
        ? project.proposedUnitValuePaise ?? project.unitValuePaise
        : project.unitValuePaise;
      if (status === "APPROVED" && unitValuePaise <= 0) throw new Error("Set a positive simulated unit value before approval.");
      await tx.project.update({
        where: { id: project.id },
        data: {
          status,
          ...(status === "APPROVED" ? { unitValuePaise } : {}),
          reviewerNote: parsed.data.reason || null,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: `PROJECT_${status}`,
          targetType: "PROJECT",
          targetId: project.id,
          before: JSON.stringify({ status: project.status, unitValuePaise: project.unitValuePaise }),
          after: JSON.stringify({
            status,
            unitValuePaise,
            reason: parsed.data.reason || "Approved after completed review checklist.",
            ...(parsed.data.decision === "approve" ? { checklist: Object.keys(reviewChecklistSchema.shape) } : {}),
          }),
        },
      });
      await tx.notification.create({
        data: {
          userId: project.ownerId,
          title: status === "APPROVED" ? "Project approved" : status === "REJECTED" ? "Project not approved" : "Changes requested",
          body: parsed.data.reason || `${project.title} is now live on StakeVault.`,
        },
      });
      if (status === "APPROVED") {
        await tx.evaluation.create({
          data: {
            projectId: project.id,
            adminId: admin.id,
            score: 0,
            feedback: "Approved after completed review checklist.",
            unitValuePaise,
          },
        });
      }
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not save the review decision." };
  }
  revalidatePath("/admin");
  revalidatePath("/admin/review");
  revalidatePath("/projects");
  return { success: "Review decision saved." };
}

export async function verifyAssignedProjectAction(
  _state: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const user = await requireUser();
  if (!user || user.role !== "FACULTY" || !user.facultyVerifiedAt) return { error: "Verified faculty access required." };
  const input = z.object({
    projectId: projectIdSchema,
    confirmed: z.literal("true"),
  }).safeParse({ projectId: formData.get("projectId"), confirmed: formData.get("confirmed") });
  if (!input.success) return { error: "Confirm the faculty guide and project affiliation." };
  try {
    await prisma.$transaction(async (tx) => {
      const project = await tx.project.findFirst({
        where: { id: input.data.projectId, facultyAssigneeId: user.id },
        select: { id: true, title: true, facultyVerified: true, ownerId: true },
      });
      if (!project) throw new Error("This project is not assigned to your account.");
      if (project.facultyVerified) throw new Error("This project has already been verified.");
      const updated = await tx.project.updateMany({
        where: { id: project.id, facultyAssigneeId: user.id, facultyVerified: false },
        data: { facultyVerified: true, facultyVerifiedById: user.id },
      });
      if (updated.count !== 1) throw new Error("This project has already been verified.");
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "FACULTY_PROJECT_VERIFIED",
          targetType: "PROJECT",
          targetId: project.id,
          before: JSON.stringify({ facultyVerified: false }),
          after: JSON.stringify({ facultyVerified: true }),
        },
      });
      await tx.notification.create({
        data: { userId: project.ownerId, title: "Faculty guide verified", body: `The faculty guide for ${project.title} has been verified.` },
      });
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not verify this project." };
  }
  revalidatePath("/faculty");
  revalidatePath("/admin");
  return { success: "Project affiliation verified." };
}

export async function valuationOverrideAction(
  _state: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Admin access required." };
  const input = z.object({
    projectId: projectIdSchema,
    unitValue: z.coerce.number().finite().positive().max(21_474_836),
    reason: z.string().trim().min(20).max(500),
    largeChangeConfirmed: z.enum(["true", "false"]).default("false"),
  }).safeParse({
    projectId: formData.get("projectId"),
    unitValue: formData.get("unitValue"),
    reason: formData.get("reason"),
    largeChangeConfirmed: formData.get("largeChangeConfirmed") === "true" ? "true" : "false",
  });
  if (!input.success) return { error: input.error.issues[0]?.message ?? "Enter a valid valuation and reason." };
  const nextPaise = Math.round(input.data.unitValue * 100);
  const reason = input.data.reason;
  try {
    await prisma.$transaction(async (tx) => {
      const project = await tx.project.findUnique({
        where: { id: input.data.projectId },
        select: { id: true, title: true, slug: true, ownerId: true, unitValuePaise: true },
      });
      if (!project) throw new Error("Project not found.");
      const delta = Math.abs(nextPaise - project.unitValuePaise);
      const exceedsLimit = project.unitValuePaise === 0 ? nextPaise > 0 : delta * 4 > project.unitValuePaise;
      if (exceedsLimit && input.data.largeChangeConfirmed !== "true") {
        throw new Error("Changes above 25% require the second confirmation checkbox.");
      }
      await tx.project.update({ where: { id: project.id }, data: { unitValuePaise: nextPaise } });
      await tx.performancePoint.create({
        data: { projectId: project.id, label: "Admin valuation", value: nextPaise, reason },
      });
      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: "PROJECT_VALUATION_OVERRIDE",
          targetType: "PROJECT",
          targetId: project.id,
          before: JSON.stringify({ unitValuePaise: project.unitValuePaise }),
          after: JSON.stringify({ unitValuePaise: nextPaise, reason }),
        },
      });
      const [holders, watchers] = await Promise.all([
        tx.holding.findMany({ where: { projectId: project.id, units: { gt: 0 } }, select: { userId: true } }),
        tx.watchlist.findMany({ where: { projectId: project.id }, select: { userId: true } }),
      ]);
      const recipients = new Set([project.ownerId, ...holders.map((holder) => holder.userId), ...watchers.map((watcher) => watcher.userId)]);
      await tx.notification.createMany({
        data: [...recipients].map((userId) => ({
          userId,
          title: "Project valuation changed",
          body: `${project.title} simulated unit value changed from ${formatInr(project.unitValuePaise)} to ${formatInr(nextPaise)}. Reason: ${reason}`,
        })),
      });
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not update valuation." };
  }
  revalidatePath("/admin");
  revalidatePath("/admin/projects");
  revalidatePath(`/projects/${input.data.projectId}`);
  revalidatePath("/portfolio");
  return { success: "Valuation updated, audited, and affected users notified." };
}

export async function changeUserRoleAction(
  _state: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Admin access required." };
  const input = z.object({
    userId: z.string().min(1).max(128),
    role: z.enum(["MEMBER", "EXPERT", "FACULTY", "ADMIN"]),
    reason: z.string().trim().min(20).max(500),
  }).safeParse({ userId: formData.get("userId"), role: formData.get("role"), reason: formData.get("reason") });
  if (!input.success) return { error: input.error.issues[0]?.message ?? "Invalid role change." };
  if (input.data.userId === admin.id) return { error: "You cannot change your own role." };
  try {
    const target = await prisma.user.findUnique({ where: { id: input.data.userId }, select: { id: true, role: true } });
    if (!target) return { error: "User not found." };
    await prisma.$transaction([
      prisma.user.update({ where: { id: target.id }, data: { role: input.data.role, tokenVersion: { increment: 1 } } }),
      prisma.auditLog.create({
        data: {
          actorId: admin.id,
          action: "USER_ROLE_CHANGED",
          targetType: "USER",
          targetId: target.id,
          before: JSON.stringify({ role: target.role }),
          after: JSON.stringify({ role: input.data.role, reason: input.data.reason }),
        },
      }),
    ]);
  } catch {
    return { error: "Could not update the user's role." };
  }
  revalidatePath("/admin/users");
  return { success: "Role changed and existing sessions invalidated." };
}

export async function verifyFacultyAccountAction(
  _state: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Admin access required." };
  const input = z.object({ userId: z.string().min(1).max(128) }).safeParse({ userId: formData.get("userId") });
  if (!input.success) return { error: "Invalid faculty account." };
  try {
    await prisma.$transaction(async (tx) => {
      const faculty = await tx.user.findUnique({ where: { id: input.data.userId }, select: { id: true, role: true, facultyVerifiedAt: true } });
      if (!faculty || faculty.role !== "FACULTY") throw new Error("This is not a faculty account.");
      if (faculty.facultyVerifiedAt) throw new Error("Faculty account is already verified.");
      const verifiedAt = new Date();
      await tx.user.update({ where: { id: faculty.id }, data: { facultyVerifiedAt: verifiedAt } });
      await tx.auditLog.create({
        data: { actorId: admin.id, action: "FACULTY_ACCOUNT_VERIFIED", targetType: "USER", targetId: faculty.id, before: null, after: JSON.stringify({ facultyVerifiedAt: verifiedAt.toISOString() }) },
      });
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not verify faculty account." };
  }
  revalidatePath("/admin/users");
  return { success: "Faculty account verified." };
}

export async function assignFacultyAction(
  _state: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Admin access required." };
  const input = z.object({
    projectId: projectIdSchema,
    facultyUserId: z.string().min(1).max(128),
  }).safeParse({ projectId: formData.get("projectId"), facultyUserId: formData.get("facultyUserId") });
  if (!input.success) return { error: "Choose an eligible project and verified faculty account." };
  try {
    await prisma.$transaction(async (tx) => {
      const [project, faculty] = await Promise.all([
        tx.project.findUnique({ where: { id: input.data.projectId }, select: { id: true, facultyAssigneeId: true } }),
        tx.user.findUnique({ where: { id: input.data.facultyUserId }, select: { id: true, role: true, facultyVerifiedAt: true } }),
      ]);
      if (!project || !faculty || faculty.role !== "FACULTY" || !faculty.facultyVerifiedAt) {
        throw new Error("Select a verified faculty account and existing project.");
      }
      await tx.project.update({ where: { id: project.id }, data: { facultyAssigneeId: faculty.id } });
      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: "PROJECT_FACULTY_ASSIGNED",
          targetType: "PROJECT",
          targetId: project.id,
          before: JSON.stringify({ facultyAssigneeId: project.facultyAssigneeId }),
          after: JSON.stringify({ facultyAssigneeId: faculty.id }),
        },
      });
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not assign faculty." };
  }
  revalidatePath("/admin/projects");
  revalidatePath("/faculty");
  return { success: "Faculty assignment saved." };
}

export async function moderateReportAction(
  _state: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Admin access required." };
  const input = z.object({
    reportId: z.string().min(1).max(128),
    decision: z.enum(["HIDE", "DISMISS", "WARN"]),
    reason: z.string().trim().min(5).max(500),
  }).safeParse({ reportId: formData.get("reportId"), decision: formData.get("decision"), reason: formData.get("reason") });
  if (!input.success) return { error: input.error.issues[0]?.message ?? "Invalid moderation decision." };
  const refundAll = formData.get("refundAll") === "true";
  const refundConfirmed = formData.get("refundConfirmed") === "true";
  if (input.data.decision === "HIDE" && refundAll && !refundConfirmed) return { error: "Confirm the holder refund before hiding this project." };
  try {
    await prisma.$transaction(async (tx) => {
      const report = await tx.report.findUnique({ where: { id: input.data.reportId }, select: { id: true, targetType: true, targetId: true, status: true, reporterId: true } });
      if (!report || report.status !== "OPEN") throw new Error("This report has already been resolved.");
      if (input.data.decision === "HIDE" && report.targetType === "COMMENT") {
        await tx.comment.updateMany({ where: { id: report.targetId }, data: { status: "HIDDEN" } });
      } else if (input.data.decision === "HIDE" && report.targetType === "PROJECT") {
        const project = await tx.project.findUnique({
          where: { id: report.targetId },
          select: { id: true, title: true, ownerId: true, status: true, soldUnits: true },
        });
        if (!project) throw new Error("Reported project no longer exists.");
        const holdings = refundAll
          ? await tx.holding.findMany({ where: { projectId: project.id, units: { gt: 0 } } })
          : [];
        const refundUnits = holdings.reduce((sum, holding) => sum + holding.units, 0);
        if (refundUnits > project.soldUnits) throw new Error("Holder units exceed the project unit count; no action was taken.");
        for (const holding of holdings) {
          const changed = await tx.holding.updateMany({
            where: { id: holding.id, units: holding.units, investedPaise: holding.investedPaise },
            data: { units: 0, investedPaise: 0 },
          });
          if (changed.count !== 1) throw new Error("A holding changed; no refunds were applied.");
          if (holding.investedPaise > 0) {
            await applyWalletChange(tx, {
              userId: holding.userId,
              type: "REFUND",
              amountPaise: holding.investedPaise,
              refType: "PROJECT_MODERATION_REFUND",
              refId: project.id,
            });
          }
          await tx.transaction.create({
            data: {
              userId: holding.userId,
              projectId: project.id,
              units: -holding.units,
              unitPricePaise: Math.round(holding.investedPaise / holding.units),
              totalPaise: -holding.investedPaise,
              supportType: "MONEY",
              note: "Refund at average virtual purchase price after moderation hide",
            },
          });
          await tx.notification.create({
            data: { userId: holding.userId, title: "Project holding refunded", body: `${formatInr(holding.investedPaise)} simulated value was returned for ${project.title}.` },
          });
        }
        const changed = await tx.project.updateMany({
          where: { id: project.id, soldUnits: { gte: refundUnits } },
          data: { status: "SUSPENDED", ...(refundUnits ? { soldUnits: { decrement: refundUnits } } : {}) },
        });
        if (changed.count !== 1) throw new Error("Project status changed; no moderation action was applied.");
        await tx.notification.create({
          data: { userId: project.ownerId, title: "Project hidden after moderation", body: `Your project ${project.title} was hidden. Reason: ${input.data.reason}` },
        });
      } else if (input.data.decision === "WARN") {
        const comment = report.targetType === "COMMENT"
          ? await tx.comment.findUnique({ where: { id: report.targetId }, select: { userId: true } })
          : null;
        const project = report.targetType === "PROJECT"
          ? await tx.project.findUnique({ where: { id: report.targetId }, select: { ownerId: true } })
          : null;
        const targetUserId = comment?.userId ?? project?.ownerId;
        if (targetUserId) await tx.notification.create({ data: { userId: targetUserId, title: "Moderation warning", body: input.data.reason } });
      }
      await tx.report.update({ where: { id: report.id }, data: { status: input.data.decision === "WARN" ? "WARNED" : "RESOLVED", resolvedById: admin.id } });
      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: `REPORT_${input.data.decision}`,
          targetType: report.targetType,
          targetId: report.targetId,
          before: JSON.stringify({ reportStatus: report.status }),
          after: JSON.stringify({
            reportStatus: input.data.decision === "WARN" ? "WARNED" : "RESOLVED",
            reason: input.data.reason,
            ...(report.targetType === "PROJECT" && input.data.decision === "HIDE" ? { refundAllHolders: refundAll } : {}),
          }),
        },
      });
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not moderate the report." };
  }
  revalidatePath("/admin/reports");
  revalidatePath("/admin/projects");
  revalidatePath("/projects");
  return { success: "Moderation decision recorded." };
}

export async function saveAdminSettingsAction(
  _state: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Admin access required." };
  const input = z.object({
    startingWalletRupees: z.coerce.number().finite().min(0).max(10_000_000),
    investorCapPercent: z.coerce.number().finite().min(1).max(100),
    categories: z.string().trim().min(1).max(2000),
    maintenanceBanner: z.string().trim().max(300),
    reason: z.string().trim().min(20).max(500),
  }).safeParse({
    startingWalletRupees: formData.get("startingWalletRupees"),
    investorCapPercent: formData.get("investorCapPercent"),
    categories: formData.get("categories"),
    maintenanceBanner: formData.get("maintenanceBanner"),
    reason: formData.get("reason"),
  });
  if (!input.success) return { error: input.error.issues[0]?.message ?? "Invalid settings." };
  const categories = [...new Set(input.data.categories.split(/\r?\n/).map((item) => item.trim()).filter(Boolean))];
  if (!categories.length || categories.some((item) => item.length > 40)) return { error: "Enter valid category names, one per line." };
  const values: Record<string, string> = {
    startingWalletPaise: String(Math.round(input.data.startingWalletRupees * 100)),
    investorCapPercent: String(input.data.investorCapPercent),
    categories: categories.join("\n"),
    maintenanceBanner: input.data.maintenanceBanner,
  };
  try {
    await prisma.$transaction(async (tx) => {
      for (const [key, value] of Object.entries(values)) {
        const previous = await tx.setting.findUnique({ where: { key }, select: { value: true } });
        await tx.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
        await tx.auditLog.create({
          data: {
            actorId: admin.id,
            action: "SETTING_UPDATED",
            targetType: "SETTING",
            targetId: key,
            before: JSON.stringify({ value: previous?.value ?? null }),
            after: JSON.stringify({ value, reason: input.data.reason }),
          },
        });
      }
    });
  } catch {
    return { error: "Could not save settings." };
  }
  revalidatePath("/admin/settings");
  revalidatePath("/");
  revalidatePath("/projects");
  return { success: "Settings saved and audited." };
}

export async function setUserActiveAction(
  _state: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Admin access required." };
  const input = z.object({
    userId: z.string().min(1).max(128),
    active: z.enum(["true", "false"]),
  }).safeParse({ userId: formData.get("userId"), active: formData.get("active") });
  if (!input.success) return { error: "Invalid account status update." };
  if (input.data.userId === admin.id && input.data.active === "false") return { error: "You cannot deactivate your own account." };
  const active = input.data.active === "true";
  try {
    const target = await prisma.user.findUnique({ where: { id: input.data.userId }, select: { id: true, isActive: true } });
    if (!target) return { error: "User not found." };
    await prisma.$transaction([
      prisma.user.update({ where: { id: target.id }, data: { isActive: active, ...(active ? {} : { tokenVersion: { increment: 1 } }) } }),
      prisma.auditLog.create({
        data: {
          actorId: admin.id,
          action: active ? "USER_ACTIVATED" : "USER_DEACTIVATED",
          targetType: "USER",
          targetId: target.id,
          before: JSON.stringify({ isActive: target.isActive }),
          after: JSON.stringify({ isActive: active }),
        },
      }),
    ]);
  } catch {
    return { error: "Could not update this account." };
  }
  revalidatePath("/admin/users");
  return { success: `Account ${active ? "activated" : "deactivated"}.` };
}

export async function adjustWalletBalance(
  userId: string,
  previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  void previousState;
  const admin = await requireAdmin();
  if (!admin) return { error: "Unauthorized." };
  const parsedId = z.string().min(1).max(128).safeParse(userId);
  const intent = z.literal("adjust").safeParse(formData.get("intent"));
  const input = z.object({
    amountRupees: z.coerce.number().finite().min(-50_000).max(50_000).refine((amount) => amount !== 0),
    reason: z.string().trim().min(5).max(300),
  }).safeParse({
    amountRupees: formData.get("amountRupees"),
    reason: formData.get("reason"),
  });
  if (!parsedId.success || !intent.success || !input.success) {
    return { error: "Enter a non-zero adjustment and a reason." };
  }
  if (admin.id === parsedId.data) return { error: "You cannot adjust your own wallet." };
  const adjustmentPaise = Math.round(input.data.amountRupees * 100);
  const auditId = randomUUID();
  const requestHeaders = await headers();
  const ip = (requestHeaders.get("x-real-ip") ?? requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "").slice(0, 128);

  try {
    await prisma.$transaction(async (tx) => {
      const balanceAfterPaise = await applyWalletChange(tx, {
        userId: parsedId.data,
        type: "ADJUSTMENT",
        amountPaise: adjustmentPaise,
        refType: "ADMIN_ADJUSTMENT",
        refId: auditId,
      });
      await tx.auditLog.create({
        data: {
          id: auditId,
          actorId: admin.id,
          action: "WALLET_ADJUSTMENT",
          targetType: "USER",
          targetId: parsedId.data,
          before: JSON.stringify({ balancePaise: balanceAfterPaise - adjustmentPaise }),
          after: JSON.stringify({ balancePaise: balanceAfterPaise, reason: input.data.reason }),
          ip: ip || null,
        },
      });
    });
  } catch (error) {
    if (error instanceof InsufficientWalletFundsError) return { error: "The adjustment cannot make the wallet negative." };
    return { error: "Could not adjust this wallet." };
  }
  revalidatePath("/admin");
  return { success: `Wallet adjusted by ${formatInr(adjustmentPaise)}.` };
}

export async function approveMentorRequest(
  userId: string,
  previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  void previousState;
  const admin = await requireAdmin();
  if (!admin) return { error: "Unauthorized." };
  const intent = z.literal("approve").safeParse(formData.get("intent"));
  if (!intent.success) return { error: "Invalid mentor review action." };
  const parsed = mentorIdSchema.safeParse(userId);
  if (!parsed.success) return { error: "Invalid mentor request." };
  const user = await prisma.user.findUnique({
    where: { id: parsed.data },
    select: { id: true, expertStatus: true, emailVerifiedAt: true, domain: true, expertise: true, bio: true, workshopRatePaise: true },
  });
  if (!user || user.expertStatus !== "PENDING") {
    return { error: "This mentor request is no longer pending." };
  }
  if (!user.emailVerifiedAt) return { error: "The mentor applicant must verify their email first." };
  try {
    await prisma.$transaction(async (tx) => {
      const changed = await tx.user.updateMany({
        where: { id: user.id, expertStatus: "PENDING" },
        data: { role: "EXPERT", expertStatus: "APPROVED" },
      });
      if (changed.count !== 1) throw new Error("This mentor request is no longer pending.");
      await tx.expertProfile.create({
        data: {
          userId: user.id,
          domain: user.domain || "General advisory",
          expertise: user.expertise || "Mentoring and advisory",
          bio: user.bio || "Open to guiding emerging teams.",
          yearsExperience: 0,
          workshopRatePaise: user.workshopRatePaise ?? 0,
        },
      });
      await tx.auditLog.create({
        data: { actorId: admin.id, action: "MENTOR_REQUEST_APPROVED", targetType: "USER", targetId: user.id, before: JSON.stringify({ expertStatus: "PENDING", role: "MEMBER" }), after: JSON.stringify({ expertStatus: "APPROVED", role: "EXPERT" }) },
      });
      await tx.notification.create({ data: { userId: user.id, title: "Mentor access approved", body: "Your expert profile is now available to the StakeVault community." } });
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not approve mentor access." };
  }
  revalidatePath("/admin");
  revalidatePath("/experts");
  return { success: "Mentor access approved." };
}

export async function rejectMentorRequest(
  userId: string,
  previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  void previousState;
  const admin = await requireAdmin();
  if (!admin) return { error: "Unauthorized." };
  const intent = z.literal("reject").safeParse(formData.get("intent"));
  if (!intent.success) return { error: "Invalid mentor review action." };
  const parsed = mentorIdSchema.safeParse(userId);
  if (!parsed.success) return { error: "Invalid mentor request." };
  try {
    await prisma.$transaction(async (tx) => {
      const result = await tx.user.updateMany({
        where: { id: parsed.data, expertStatus: "PENDING" },
        data: { expertStatus: "REJECTED" },
      });
      if (result.count === 0) throw new Error("This mentor request is no longer pending.");
      await tx.auditLog.create({
        data: { actorId: admin.id, action: "MENTOR_REQUEST_REJECTED", targetType: "USER", targetId: parsed.data, before: JSON.stringify({ expertStatus: "PENDING" }), after: JSON.stringify({ expertStatus: "REJECTED" }) },
      });
      await tx.notification.create({ data: { userId: parsed.data, title: "Mentor request declined", body: "Your mentor access request was not approved at this time." } });
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not reject mentor request." };
  }
  revalidatePath("/admin");
  return { success: "Mentor request declined." };
}

export async function verifyMilestone(
  milestoneId: string,
  previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  void previousState;
  const admin = await requireAdmin();
  if (!admin) return { error: "Unauthorized." };
  const parsedId = z.string().min(1).max(128).safeParse(milestoneId);
  const intent = z.literal("verify").safeParse(formData.get("intent"));
  if (!parsedId.success || !intent.success) {
    return { error: "Invalid milestone verification request." };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const milestone = await tx.milestone.findUnique({
        where: { id: parsedId.data },
        select: {
          id: true,
          projectId: true,
          done: true,
          verifiedByAdmin: true,
          proofFileId: true,
          proofUrl: true,
          project: { select: { title: true, ownerId: true } },
        },
      });
      if (!milestone || !milestone.done || milestone.verifiedByAdmin || (!milestone.proofFileId && !milestone.proofUrl)) return false;

      const updated = await tx.milestone.updateMany({
        where: { id: milestone.id, done: true, verifiedByAdmin: false },
        data: { verifiedByAdmin: true },
      });
      if (updated.count !== 1) return false;

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: "MILESTONE_VERIFIED",
          targetType: "MILESTONE",
          targetId: milestone.id,
          before: JSON.stringify({ verifiedByAdmin: false }),
          after: JSON.stringify({ verifiedByAdmin: true, projectId: milestone.projectId }),
        },
      });
      const [holdings, watchers] = await Promise.all([
        tx.holding.findMany({ where: { projectId: milestone.projectId }, select: { userId: true } }),
        tx.watchlist.findMany({ where: { projectId: milestone.projectId }, select: { userId: true } }),
      ]);
      const recipients = new Set([
        milestone.project.ownerId,
        ...holdings.map((holding) => holding.userId),
        ...watchers.map((watcher) => watcher.userId),
      ]);
      await tx.notification.createMany({
        data: [...recipients].map((userId) => ({
          userId,
          title: "Project milestone verified",
          body: `A milestone for ${milestone.project.title} was verified by an administrator.`,
        })),
      });
      return true;
    });
    if (!result) return { error: "This completed milestone is no longer awaiting verification." };
  } catch {
    return { error: "Could not verify this milestone." };
  }

  revalidatePath("/admin");
  revalidatePath("/home");
  return { success: "Milestone verified." };
}

export async function approveProject(
  projectId: string,
  previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Unauthorized." };
  const parsedId = projectIdSchema.safeParse(projectId);
  const intent = z.literal("approve").safeParse(formData.get("intent") ?? formData.get("decision"));
  if (!parsedId.success || !intent.success) return { error: "Invalid approval request." };
  const forwarded = new FormData();
  forwarded.set("projectId", parsedId.data);
  forwarded.set("decision", "approve");
  for (const key of Object.keys(reviewChecklistSchema.shape)) {
    if (formData.get(key) === "true") forwarded.set(key, "true");
  }
  return reviewProjectAction(previousState, forwarded);
}

export async function rejectProject(
  projectId: string,
  previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Unauthorized." };
  const parsedId = projectIdSchema.safeParse(projectId);
  const intent = z.literal("reject").safeParse(formData.get("intent") ?? formData.get("decision"));
  const reason = z.string().trim().min(20).max(1000).safeParse(formData.get("feedback") ?? formData.get("reason"));
  if (!parsedId.success || !intent.success || !reason.success) return { error: "Enter a rejection reason of at least 20 characters." };
  const forwarded = new FormData();
  forwarded.set("projectId", parsedId.data);
  forwarded.set("decision", "reject");
  forwarded.set("reason", reason.data);
  return reviewProjectAction(previousState, forwarded);
}

export async function requestChanges(
  projectId: string,
  previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Unauthorized." };
  const parsedId = projectIdSchema.safeParse(projectId);
  const intent = z.literal("changes").safeParse(formData.get("intent") ?? formData.get("decision"));
  const reason = z.string().trim().min(20).max(1000).safeParse(formData.get("feedback") ?? formData.get("reason"));
  if (!parsedId.success || !intent.success || !reason.success) return { error: "Enter a change request reason of at least 20 characters." };
  const forwarded = new FormData();
  forwarded.set("projectId", parsedId.data);
  forwarded.set("decision", "changes");
  forwarded.set("reason", reason.data);
  return reviewProjectAction(previousState, forwarded);
}

export async function suspendProject(
  projectId: string,
  previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  void previousState;
  const admin = await requireAdmin();
  if (!admin) return { error: "Unauthorized." };
  const parsedId = projectIdSchema.safeParse(projectId);
  const intent = z.literal("suspend").safeParse(formData.get("intent"));
  if (!parsedId.success || !intent.success) return { error: "Invalid suspension request." };
  const refundAll = formData.get("refundAll") === "true";
  const refundConfirmed = formData.get("refundConfirmed") === "true";
  if (refundAll && !refundConfirmed) return { error: "Confirm the holder refund before continuing." };
  try {
    await prisma.$transaction(async (tx) => {
      const project = await tx.project.findUnique({
        where: { id: parsedId.data },
        select: { id: true, title: true, ownerId: true, status: true, soldUnits: true },
      });
      if (!project) throw new Error("Project not found.");
      const holdings = refundAll
        ? await tx.holding.findMany({ where: { projectId: project.id, units: { gt: 0 } } })
        : [];
      const refundUnits = holdings.reduce((sum, holding) => sum + holding.units, 0);
      if (refundUnits > project.soldUnits) throw new Error("Holder units exceed the project sold-unit count; no changes were made.");
      for (const holding of holdings) {
        const changed = await tx.holding.updateMany({
          where: { id: holding.id, units: holding.units, investedPaise: holding.investedPaise },
          data: { units: 0, investedPaise: 0 },
        });
        if (changed.count !== 1) throw new Error("A holder position changed; no refunds were applied.");
        if (holding.investedPaise > 0) {
          await applyWalletChange(tx, {
            userId: holding.userId,
            type: "REFUND",
            amountPaise: holding.investedPaise,
            refType: "PROJECT_SUSPENSION_REFUND",
            refId: project.id,
          });
        }
        await tx.transaction.create({
          data: {
            userId: holding.userId,
            projectId: project.id,
            units: -holding.units,
            unitPricePaise: holding.units ? Math.round(holding.investedPaise / holding.units) : 0,
            totalPaise: -holding.investedPaise,
            supportType: "MONEY",
            note: "Refund at average virtual purchase price after project suspension",
          },
        });
        await tx.notification.create({
          data: {
            userId: holding.userId,
            title: "Project holding refunded",
            body: `${formatInr(holding.investedPaise)} simulated value was returned for ${project.title}.`,
          },
        });
      }
      if (refundUnits) {
        const changedProject = await tx.project.updateMany({
          where: { id: project.id, soldUnits: { gte: refundUnits } },
          data: { soldUnits: { decrement: refundUnits }, status: "SUSPENDED" },
        });
        if (changedProject.count !== 1) throw new Error("Project unit count changed; no refunds were applied.");
      } else {
        await tx.project.update({ where: { id: project.id }, data: { status: "SUSPENDED" } });
      }
      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: refundAll ? "PROJECT_SUSPENDED_WITH_REFUNDS" : "PROJECT_SUSPENDED",
          targetType: "PROJECT",
          targetId: project.id,
          before: JSON.stringify({ status: project.status, soldUnits: project.soldUnits }),
          after: JSON.stringify({ status: "SUSPENDED", refundedHolders: holdings.length, refundUnits }),
        },
      });
      await tx.notification.create({
        data: {
          userId: project.ownerId,
          title: "Project suspended",
          body: `${project.title} is hidden from the marketplace${refundAll ? " and holder cost basis refunds were issued" : ""}.`,
        },
      });
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not suspend this project." };
  }
  revalidatePath("/admin");
  revalidatePath("/projects");
  return { success: "Project suspended." };
}

export async function reopenProject(
  projectId: string,
  previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  void previousState;
  const admin = await requireAdmin();
  if (!admin) return { error: "Unauthorized." };
  const parsedId = projectIdSchema.safeParse(projectId);
  const intent = z.literal("reopen").safeParse(formData.get("intent"));
  if (!parsedId.success || !intent.success) return { error: "Invalid reopen request." };
  try {
    await prisma.$transaction(async (tx) => {
      const project = await tx.project.findUnique({ where: { id: parsedId.data }, select: { id: true, status: true, ownerId: true, title: true } });
      if (!project || project.status !== "SUSPENDED") throw new Error("Only suspended projects can be reopened.");
      await tx.project.update({ where: { id: project.id }, data: { status: "APPROVED" } });
      await tx.auditLog.create({
        data: { actorId: admin.id, action: "PROJECT_REOPENED", targetType: "PROJECT", targetId: project.id, before: JSON.stringify({ status: project.status }), after: JSON.stringify({ status: "APPROVED" }) },
      });
      await tx.notification.create({ data: { userId: project.ownerId, title: "Project reopened", body: `${project.title} has been reopened on StakeVault.` } });
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not reopen this project." };
  }
  revalidatePath("/admin");
  revalidatePath("/projects");
  return { success: "Project reopened." };
}

export async function evaluateProject(
  projectId: string,
  previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Unauthorized." };
  const parsedId = projectIdSchema.safeParse(projectId);
  const intent = z.literal("evaluate").safeParse(formData.get("intent"));
  const reason = z.string().trim().min(20).max(500).safeParse(formData.get("feedback"));
  if (!parsedId.success || !intent.success || !reason.success) return { error: "A valuation reason of at least 20 characters is required." };
  const forwarded = new FormData();
  forwarded.set("projectId", parsedId.data);
  forwarded.set("unitValue", String(formData.get("unitValue") ?? ""));
  forwarded.set("reason", reason.data);
  forwarded.set("largeChangeConfirmed", formData.get("largeChangeConfirmed") === "true" ? "true" : "false");
  return valuationOverrideAction(previousState, forwarded);
}

export async function setUserActive(
  userId: string,
  isActive: boolean,
  previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Unauthorized." };
  const intent = z.literal("setActive").safeParse(formData.get("intent"));
  const input = z.object({ userId: z.string().min(1).max(128), isActive: z.boolean() }).safeParse({
    userId,
    isActive,
  });
  if (!input.success || !intent.success) return { error: "Invalid account update." };
  if (admin.id === input.data.userId) return { error: "You cannot deactivate yourself." };
  const forwarded = new FormData();
  forwarded.set("userId", input.data.userId);
  forwarded.set("active", String(input.data.isActive));
  return setUserActiveAction(previousState, forwarded);
}
