import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { env } from "./env";

const COOKIE = "sv_session";

const secret = new TextEncoder().encode(env.AUTH_SECRET);

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  tokenVersion: number;
};

export async function signSession(user: SessionUser) {
  return new SignJWT({
    name: user.name,
    email: user.email,
    role: user.role,
    tokenVersion: user.tokenVersion,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(secret);
}

export async function setSessionCookie(token: string) {
  const store = await cookies();
  store.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(COOKIE);
}

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    const id = payload.sub;
    if (!id) return null;
    return {
      id,
      name: String(payload.name ?? ""),
      email: String(payload.email ?? ""),
      role: String(payload.role ?? "MEMBER"),
      tokenVersion: Number(payload.tokenVersion ?? -1),
    };
  } catch {
    return null;
  }
}

export async function requireUser() {
  const session = await getSession();
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      expertStatus: true,
      tokenVersion: true,
      emailVerifiedAt: true,
      domain: true,
      expertise: true,
      bio: true,
      workshopRatePaise: true,
      institution: true,
      userType: true,
      facultyVerifiedAt: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      wallet: { select: { id: true, userId: true, balancePaise: true, initialBalancePaise: true } },
    },
  });
  if (
    !user ||
    !user.isActive ||
    user.tokenVersion !== session.tokenVersion
  ) {
    return null;
  }
  return user;
}

export async function requireVerifiedUser() {
  const user = await requireUser();
  if (!user?.emailVerifiedAt) return null;
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (!user || user.role !== "ADMIN") return null;
  return user;
}
