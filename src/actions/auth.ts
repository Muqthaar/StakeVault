"use server";

import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { safeRedirect } from "@/lib/safe-redirect";
import {
  clearFailedAttempts,
  loginLockoutSeconds,
  recordFailedAttempt,
} from "@/lib/rate-limit";
import {
  clearSessionCookie,
  requireUser,
  setSessionCookie,
  signSession,
} from "@/lib/auth";
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { USER_TYPES } from "@/lib/constants";
import { applyWalletChange } from "@/lib/ledger";
import { getNumericSetting } from "@/lib/settings";

const registerSchema = z.object({
  name: z.string().min(2, "Enter your full name"),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  requestMentor: z.boolean().default(false),
  userType: z.enum(USER_TYPES).default("PUBLIC"),
  institution: z.string().trim().max(160).optional(),
  domain: z.string().optional(),
  expertise: z.string().optional(),
  bio: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

export type FormState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
};

async function requestIp() {
  const requestHeaders = await headers();
  return (
    requestHeaders.get("x-real-ip") ??
    requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

function lockoutMessage(seconds: number) {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `Too many attempts. Please try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}

function noteFailedAttempt(email: string, ip: string, message: string): FormState {
  const lockoutSeconds = recordFailedAttempt(email, ip);
  return lockoutSeconds ? { error: lockoutMessage(lockoutSeconds) } : { error: message };
}

async function sendVerificationEmail(email: string, link: string) {
  if (process.env.NODE_ENV !== "production") {
    console.info(`StakeVault email verification link for ${email}: ${link}`);
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [email],
      subject: "Verify your StakeVault email",
      html: `<p>Verify your StakeVault email:</p><p><a href="${link}">Verify email</a></p>`,
    }),
  });
  if (!response.ok) throw new Error("Could not send verification email.");
}

export async function registerAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const emailInput = String(formData.get("email") ?? "").trim().toLowerCase();
  const ip = await requestIp();
  const lockout = loginLockoutSeconds(emailInput, ip);
  if (lockout) return { error: lockoutMessage(lockout) };

  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    requestMentor: formData.get("requestMentor") === "on",
    userType: formData.get("userType") || "PUBLIC",
    institution: formData.get("institution") || undefined,
    domain: formData.get("domain") || undefined,
    expertise: formData.get("expertise") || undefined,
    bio: formData.get("bio") || undefined,
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0])] = issue.message;
    }
    const failure = noteFailedAttempt(emailInput, ip, "Please correct the highlighted fields.");
    return failure.error?.startsWith("Too many") ? failure : { fieldErrors };
  }

  const email = parsed.data.email.toLowerCase().trim();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return noteFailedAttempt(email, ip, "An account with this email already exists.");

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const verificationToken = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(verificationToken).digest("hex");
  const signupBonusPaise = await getNumericSetting("startingWalletPaise");
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        name: parsed.data.name.trim(),
        email,
        passwordHash,
        role: "MEMBER",
        expertStatus: parsed.data.requestMentor ? "PENDING" : "NONE",
        userType: parsed.data.userType,
        institution: parsed.data.institution || null,
        domain: parsed.data.domain?.trim() || null,
        expertise: parsed.data.expertise?.trim() || null,
        bio: parsed.data.bio?.trim() || null,
        wallet: { create: { balancePaise: 0, initialBalancePaise: 0 } },
        verificationTokens: {
          create: {
            tokenHash,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        },
      },
    });
    await applyWalletChange(tx, {
      userId: created.id,
      type: "SIGNUP_BONUS",
      amountPaise: Math.round(signupBonusPaise),
      refType: "USER_SIGNUP",
      refId: created.id,
    });
    return created;
  });

  clearFailedAttempts(email, ip);
  const baseUrl = env.APP_URL ?? "http://localhost:3000";
  const verificationLink = `${baseUrl.replace(/\/$/, "")}/verify-email?token=${verificationToken}`;
  try {
    await sendVerificationEmail(user.email, verificationLink);
  } catch {
    return { error: "Your account was created, but the verification email could not be sent. Contact support." };
  }

  const token = await signSession({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    tokenVersion: user.tokenVersion,
  });
  await setSessionCookie(token);
  redirect("/home");
}

export async function loginAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const emailInput = String(formData.get("email") ?? "").trim().toLowerCase();
  const ip = await requestIp();
  const lockout = loginLockoutSeconds(emailInput, ip);
  if (lockout) return { error: lockoutMessage(lockout) };

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0])] = issue.message;
    }
    const failure = noteFailedAttempt(emailInput, ip, "Please correct the highlighted fields.");
    return failure.error?.startsWith("Too many") ? failure : { fieldErrors };
  }

  const email = parsed.data.email.toLowerCase().trim();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return noteFailedAttempt(email, ip, "Invalid email or password.");
  if (!user.isActive) return noteFailedAttempt(email, ip, "This account has been deactivated.");

  const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!ok) return noteFailedAttempt(email, ip, "Invalid email or password.");
  clearFailedAttempts(email, ip);

  const token = await signSession({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    tokenVersion: user.tokenVersion,
  });
  await setSessionCookie(token);
  redirect(safeRedirect(String(formData.get("next") || "/home")));
}

export async function verifyEmailAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsedToken = z.string().regex(/^[a-f0-9]{64}$/).safeParse(formData.get("token"));
  if (!parsedToken.success) return { error: "This verification link is invalid or expired." };

  const tokenHash = createHash("sha256").update(parsedToken.data).digest("hex");
  const verification = await prisma.verificationToken.findUnique({
    where: { tokenHash },
  });
  if (!verification || verification.expiresAt <= new Date()) {
    return { error: "This verification link is invalid or expired." };
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: verification.userId },
      data: { emailVerifiedAt: new Date() },
    }),
    prisma.verificationToken.delete({ where: { id: verification.id } }),
  ]);
  return { success: "Your email is verified. You can now invest and submit projects." };
}

export async function resendVerificationAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = z.object({ intent: z.literal("resend") }).safeParse({
    intent: formData.get("intent"),
  });
  if (!parsed.success) return { error: "Invalid verification request." };

  const user = await requireUser();
  if (!user) return { error: "Please log in to request a verification email." };
  if (user.emailVerifiedAt) return { success: "Your email is already verified." };

  const ip = await requestIp();
  const lockout = loginLockoutSeconds(user.email, ip);
  if (lockout) return { error: lockoutMessage(lockout) };
  recordFailedAttempt(user.email, ip);

  const verificationToken = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(verificationToken).digest("hex");
  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { userId: user.id } }),
    prisma.verificationToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    }),
  ]);

  const baseUrl = env.APP_URL ?? "http://localhost:3000";
  const verificationLink = `${baseUrl.replace(/\/$/, "")}/verify-email?token=${verificationToken}`;
  try {
    await sendVerificationEmail(user.email, verificationLink);
  } catch {
    return { error: "Could not send a verification email. Please try again later." };
  }
  return { success: "A new verification link has been sent." };
}

export async function logoutAction() {
  await clearSessionCookie();
  redirect("/");
}
