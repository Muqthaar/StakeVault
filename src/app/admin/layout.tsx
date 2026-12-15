import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

const sections = [
  ["Overview", "/admin"],
  ["Review queue", "/admin/review"],
  ["Projects", "/admin/projects"],
  ["Users", "/admin/users"],
  ["Reports", "/admin/reports"],
  ["Audit log", "/admin/audit"],
  ["Settings", "/admin/settings"],
] as const;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();
  if (!admin) redirect("/login");

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside>
          <nav aria-label="Admin navigation" className="sticky top-24 flex gap-2 overflow-x-auto rounded-2xl border border-line bg-surface p-3 lg:flex-col">
            {sections.map(([label, href]) => (
              <Link key={href} href={href} className="shrink-0 rounded-xl px-3 py-2 text-sm font-medium text-foreground hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                {label}
              </Link>
            ))}
          </nav>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
