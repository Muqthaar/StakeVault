"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const commentLimit = 5;
const commentWindowMs = 10 * 60 * 1000;
const commentAttempts = new Map<string, number[]>();

function isRateLimited(userId: string, now = Date.now()) {
  const timestamps = (commentAttempts.get(userId) ?? []).filter((timestamp) => now - timestamp < commentWindowMs);
  if (timestamps.length >= commentLimit) {
    commentAttempts.set(userId, timestamps);
    return true;
  }
  timestamps.push(now);
  commentAttempts.set(userId, timestamps);
  return false;
}

const commentSchema = z.object({
  projectId: z.string().min(1).max(128),
  parentId: z.string().max(128),
  body: z.string().trim().min(3).max(2000),
  isQuestion: z.enum(["true", "false"]),
});

export async function createCommentAction(_state: { error?: string; success?: string }, formData: FormData) {
  const user = await requireUser();
  if (!user) return { error: "Sign in to join the project discussion." };
  if (!user.emailVerifiedAt) return { error: "Verify your email before posting." };
  const input = commentSchema.safeParse({
    projectId: formData.get("projectId"),
    parentId: String(formData.get("parentId") ?? ""),
    body: formData.get("body"),
    isQuestion: String(formData.get("isQuestion") ?? "true"),
  });
  if (!input.success) return { error: input.error.issues[0]?.message ?? "Invalid comment." };
  if (isRateLimited(user.id)) return { error: "You are posting too quickly. Please wait before posting again." };

  const project = await prisma.project.findFirst({
    where: { id: input.data.projectId, status: "APPROVED" },
    select: { id: true, slug: true, ownerId: true, title: true },
  });
  if (!project) return { error: "Project not found." };
  if (input.data.parentId) {
    const parent = await prisma.comment.findFirst({
      where: { id: input.data.parentId, projectId: project.id, status: "VISIBLE" },
      select: { id: true, userId: true, isQuestion: true },
    });
    if (!parent) return { error: "This discussion thread is unavailable." };
    if (parent.isQuestion && user.id !== project.ownerId && user.id !== parent.userId) {
      return { error: "Only the project owner or question author can reply to this question." };
    }
  }
  try {
    await prisma.$transaction(async (tx) => {
      await tx.comment.create({
        data: {
          projectId: project.id,
          userId: user.id,
          parentId: input.data.parentId || null,
          body: input.data.body,
          isQuestion: !input.data.parentId && input.data.isQuestion === "true",
        },
        select: { id: true },
      });
      if (user.id !== project.ownerId) {
        await tx.notification.create({
          data: {
            userId: project.ownerId,
            title: input.data.parentId ? "New project reply" : "New project question",
            body: `${user.name} posted in ${project.title}.`,
          },
        });
      } else if (input.data.parentId) {
        const parent = await tx.comment.findUnique({ where: { id: input.data.parentId }, select: { userId: true } });
        if (parent && parent.userId !== user.id) {
          await tx.notification.create({
            data: { userId: parent.userId, title: "Project owner replied", body: `The owner replied to your discussion in ${project.title}.` },
          });
        }
      }
    });
    revalidatePath(`/projects/${project.slug}`);
    return { success: "Your post was added." };
  } catch {
    return { error: "Could not post your comment. Please retry." };
  }
}

export async function reportCommentAction(_state: { error?: string; success?: string }, formData: FormData) {
  const user = await requireUser();
  if (!user) return { error: "Sign in to report a post." };
  const input = z.object({ commentId: z.string().min(1).max(128), reason: z.string().trim().min(5).max(500) }).safeParse({
    commentId: formData.get("commentId"),
    reason: formData.get("reason"),
  });
  if (!input.success) return { error: "Enter a short reason for the report." };
  const comment = await prisma.comment.findFirst({ where: { id: input.data.commentId, status: "VISIBLE" }, select: { id: true } });
  if (!comment) return { error: "This post is no longer available." };
  try {
    await prisma.report.create({ data: { reporterId: user.id, targetType: "COMMENT", targetId: comment.id, reason: input.data.reason } });
  } catch {
    return { error: "Could not submit the report." };
  }
  return { success: "Report sent to moderators." };
}

export async function reportProjectAction(
  _state: { error?: string; success?: string },
  formData: FormData,
): Promise<{ error?: string; success?: string }> {
  const user = await requireUser();
  if (!user) return { error: "Sign in to report a project." };
  const input = z.object({
    projectId: z.string().min(1).max(128),
    reason: z.string().trim().min(5).max(500),
  }).safeParse({ projectId: formData.get("projectId"), reason: formData.get("reason") });
  if (!input.success) return { error: input.error.issues[0]?.message ?? "Enter a report reason." };
  const project = await prisma.project.findFirst({
    where: { id: input.data.projectId, status: "APPROVED" },
    select: { id: true, ownerId: true },
  });
  if (!project || project.ownerId === user.id) return { error: "This project is not available to report." };
  try {
    await prisma.report.create({
      data: { reporterId: user.id, targetType: "PROJECT", targetId: project.id, reason: input.data.reason },
    });
  } catch {
    return { error: "Could not submit the report." };
  }
  return { success: "Report sent to moderators." };
}

export async function hideCommentAction(_state: { error?: string; success?: string }, formData: FormData) {
  const admin = await requireAdmin();
  if (!admin) return { error: "Admin access required." };
  const commentId = z.string().min(1).max(128).safeParse(formData.get("commentId"));
  if (!commentId.success) return { error: "Invalid comment." };
  const comment = await prisma.comment.findUnique({ where: { id: commentId.data }, select: { id: true, status: true, project: { select: { slug: true } } } });
  if (!comment) return { error: "Comment not found." };
  try {
    await prisma.$transaction(async (tx) => {
      const hidden = await tx.comment.updateMany({ where: { id: comment.id, status: "VISIBLE" }, data: { status: "HIDDEN" } });
      if (hidden.count !== 1) throw new Error("Comment is no longer visible.");
      await tx.report.updateMany({
        where: { targetType: "COMMENT", targetId: comment.id, status: "OPEN" },
        data: { status: "RESOLVED", resolvedById: admin.id },
      });
      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: "COMMENT_HIDDEN",
          targetType: "COMMENT",
          targetId: comment.id,
          before: JSON.stringify({ status: comment.status }),
          after: JSON.stringify({ status: "HIDDEN" }),
        },
      });
    });
  } catch {
    return { error: "Could not hide this comment." };
  }
  revalidatePath(`/projects/${comment.project.slug}`);
  revalidatePath("/admin");
  return { success: "Comment hidden." };
}

export async function markAllNotificationsReadAction(_state: { error?: string; success?: string }, _formData: FormData) {
  void _state;
  void _formData;
  const user = await requireUser();
  if (!user) return { error: "Sign in to manage notifications." };
  try {
    await prisma.notification.updateMany({ where: { userId: user.id, read: false }, data: { read: true } });
  } catch {
    return { error: "Could not update notifications." };
  }
  revalidatePath("/notifications");
  return { success: "Notifications marked as read." };
}

export async function markNotificationReadAction(notificationIdInput: unknown) {
  const user = await requireUser();
  if (!user) return { error: "Sign in to manage notifications." };
  const notificationId = z.string().min(1).max(128).safeParse(notificationIdInput);
  if (!notificationId.success) return { error: "Invalid notification." };
  try {
    await prisma.notification.updateMany({
      where: { id: notificationId.data, userId: user.id, read: false },
      data: { read: true },
    });
  } catch {
    return { error: "Could not update this notification." };
  }
  revalidatePath("/notifications");
  return { success: "Notification marked as read." };
}
