import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Faculty verification",
  robots: { index: false, follow: false },
};

export default async function FacultyLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  if (!user || user.role !== "FACULTY" || !user.facultyVerifiedAt) redirect("/home");
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold">Faculty verification</h1><p className="text-sm text-muted">Review only projects assigned to your account.</p></div>
        <Link href="/faculty" className="text-sm font-medium text-primary underline">Assigned projects</Link>
      </header>
      {children}
    </div>
  );
}
