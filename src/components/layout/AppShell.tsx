import { Toaster } from "sonner";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { BottomNav } from "./BottomNav";
import type { SessionUser } from "@/lib/auth";

export function AppShell({
  user,
  theme,
  maintenanceBanner,
  initialNotifications,
  unreadCount,
  children,
}: {
  user: SessionUser | null;
  theme: "dark" | "light";
  maintenanceBanner: string;
  initialNotifications: { id: string; title: string; body: string; createdAt: string; read: boolean }[];
  unreadCount: number;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background pb-16 text-foreground md:pb-0">
      <Navbar user={user} initialTheme={theme} initialNotifications={initialNotifications} unreadCount={unreadCount} />
      {user?.role === "ADMIN" ? <div className="mx-auto mt-3 w-full max-w-6xl px-4"><p className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm font-semibold text-foreground">Admin account: read and moderate only</p></div> : null}
      {maintenanceBanner.trim() ? <div role="status" className="mx-auto mt-3 w-full max-w-6xl px-4"><p className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-foreground">{maintenanceBanner}</p></div> : null}
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 md:py-8 focus:outline-none">{children}</main>
      <Footer />
      <BottomNav />
      <Toaster richColors position="top-center" />
    </div>
  );
}
