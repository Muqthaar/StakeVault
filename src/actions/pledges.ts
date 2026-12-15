"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireVerifiedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type PledgeState = { error?: string; success?: string };

export async function createPledgeAction(_state: PledgeState, formData: FormData): Promise<PledgeState> {
  const user = await requireVerifiedUser();
  if (!user) return { error: "Sign in and verify your email to create a pledge." };
  if (user.role === "ADMIN" || user.role === "FACULTY") {
    return { error: "Admin and faculty accounts cannot create pledges." };
  }
  const input = z.object({
    projectId: z.string().min(1).max(128),
    units: z.coerce.number().int().min(1).max(1_000_000),
    intervalDays: z.coerce.number().int().refine((value) => [7, 14, 30].includes(value)),
  }).safeParse({
    projectId: formData.get("projectId"),
    units: formData.get("units"),
    intervalDays: formData.get("intervalDays"),
  });
  if (!input.success) return { error: input.error.issues[0]?.message ?? "Enter valid pledge details." };
  const project = await prisma.project.findUnique({ where: { id: input.data.projectId }, select: { id: true, ownerId: true, status: true, title: true } });
  if (!project || project.status !== "APPROVED") return { error: "This project is not open for pledges." };
  if (project.ownerId === user.id) return { error: "You cannot pledge to your own project." };
  try {
    await prisma.recurringPledge.create({
      data: {
        userId: user.id,
        projectId: project.id,
        unitsPerRun: input.data.units,
        intervalDays: input.data.intervalDays,
        nextRunAt: new Date(Date.now() + input.data.intervalDays * 86_400_000),
      },
    });
  } catch {
    return { error: "Could not create the pledge." };
  }
  revalidatePath("/portfolio/pledges");
  return { success: `Recurring pledge created for ${project.title}.` };
}

export async function managePledgeAction(_state: PledgeState, formData: FormData): Promise<PledgeState> {
  const user = await requireVerifiedUser();
  if (!user) return { error: "Sign in and verify your email to manage pledges." };
  const input = z.object({
    pledgeId: z.string().min(1).max(128),
    intent: z.enum(["pause", "resume", "cancel"]),
  }).safeParse({ pledgeId: formData.get("pledgeId"), intent: formData.get("intent") });
  if (!input.success) return { error: "Invalid pledge action." };
  try {
    if (input.data.intent === "cancel") {
      const deleted = await prisma.recurringPledge.deleteMany({ where: { id: input.data.pledgeId, userId: user.id } });
      if (!deleted.count) return { error: "Pledge not found." };
    } else {
      const updated = await prisma.recurringPledge.updateMany({
        where: { id: input.data.pledgeId, userId: user.id },
        data: { active: input.data.intent === "resume" },
      });
      if (!updated.count) return { error: "Pledge not found." };
    }
  } catch {
    return { error: "Could not update the pledge." };
  }
  revalidatePath("/portfolio/pledges");
  return { success: `Pledge ${input.data.intent === "cancel" ? "cancelled" : `${input.data.intent}d`}.` };
}
