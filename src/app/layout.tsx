import localFont from "next/font/local";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { MotionConfig } from "motion/react";
import "./globals.css";
import { AppShell } from "@/components/layout/AppShell";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSettingValues } from "@/lib/settings";
import { RouteFocusManager } from "@/components/layout/RouteFocusManager";
import { env } from "@/lib/env";

const inter = localFont({
  src: [
    { path: "./fonts/inter-latin-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/inter-latin-600.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  ...(env.APP_URL ? { metadataBase: new URL(env.APP_URL) } : {}),
  title: {
    default: "StakeVault",
    template: "%s · StakeVault",
  },
  description:
    "Discover student projects, invest virtually, and track simulated progress.",
  openGraph: {
    type: "website",
    siteName: "StakeVault",
    title: "StakeVault",
    description: "Discover student projects and back them with virtual funds.",
  },
  manifest: "/manifest.webmanifest",
  applicationName: "StakeVault",
  appleWebApp: { capable: true, title: "StakeVault", statusBarStyle: "black-translucent" },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const requestedTheme = cookieStore.get("sv_theme")?.value;
  const theme = requestedTheme === "light" ? "light" : "dark";
  const user = await requireUser();
  const [initialNotifications, unreadCount] = user
    ? await Promise.all([
        prisma.notification.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: "desc" },
          take: 5,
          select: { id: true, title: true, body: true, createdAt: true, read: true },
        }),
        prisma.notification.count({ where: { userId: user.id, read: false } }),
      ])
    : [[], 0];
  const { maintenanceBanner } = await getSettingValues();
  return (
    <html lang="en" data-theme={theme} className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <MotionConfig reducedMotion="user">
          <RouteFocusManager />
          <AppShell user={user} theme={theme} maintenanceBanner={maintenanceBanner} initialNotifications={initialNotifications.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() }))} unreadCount={unreadCount}>{children}</AppShell>
        </MotionConfig>
      </body>
    </html>
  );
}
