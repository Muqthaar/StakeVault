"use server";

import { prisma } from "@/lib/prisma";
import { requireUser, setSessionCookie, signSession } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";

export type ProfileActionState = { error?: string; success?: string };

const profileSchema = z.object({
  name: z.string().trim().min(2, "Name is too short.").max(80, "Name is too long."),
});

const passwordSchema = z.object({
  current: z.string().min(1, "Enter your current password."),
  next: z.string().min(8, "New password must be at least 8 characters.").max(128),
});

export async function updateProfileAction(
  _prev: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const user = await requireUser();
  if (!user) return { error: "Please log in." };
  const parsed = profileSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid profile name." };
  await prisma.user.update({ where: { id: user.id }, data: { name: parsed.data.name } });
  revalidatePath("/profile");
  return { success: "Name updated." };
}

export async function changePasswordAction(
  _prev: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const user = await requireUser();
  if (!user) return { error: "Please log in." };
  const parsed = passwordSchema.safeParse({
    current: formData.get("current"),
    next: formData.get("next"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid password input." };
  const account = await prisma.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true },
  });
  if (!account) return { error: "Please log in." };
  const ok = await bcrypt.compare(parsed.data.current, account.passwordHash);
  if (!ok) return { error: "Current password is incorrect." };
  const passwordHash = await bcrypt.hash(parsed.data.next, 10);
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, tokenVersion: { increment: 1 } },
  });
  await setSessionCookie(
    await signSession({
      id: updated.id,
      name: updated.name,
      email: updated.email,
      role: updated.role,
      tokenVersion: updated.tokenVersion,
    }),
  );
  return { success: "Password updated. Other sessions have been signed out." };
}
