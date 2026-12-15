import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { UserActiveForm, UserRoleForm, FacultyAccountVerifyForm } from "@/components/admin/AdminGovernanceForms";
import { Button } from "@/components/ui/Button";
import { MentorReviewActions } from "@/components/admin/MentorReviewActions";

export const metadata = { title: "User management" };

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string; active?: string; page?: string }> }) {
  const admin = await requireAdmin();
  if (!admin) redirect("/login");
  const params = await searchParams;
  const page = Math.max(1, Math.min(1000, Number.parseInt(params.page || "1", 10) || 1));
  const roles = ["MEMBER", "EXPERT", "FACULTY", "ADMIN"];
  const activeFilter = ["true", "false"].includes(params.active || "") ? params.active === "true" : undefined;
  const where = {
    ...(params.q?.trim() ? { OR: [{ name: { contains: params.q.trim().slice(0, 80) } }, { email: { contains: params.q.trim().slice(0, 80) } }] } : {}),
    ...(roles.includes(params.role || "") ? { role: params.role } : {}),
    ...(activeFilter === undefined ? {} : { isActive: activeFilter }),
  };
  const [users, total, mentorRequests] = await Promise.all([
    prisma.user.findMany({
      where,
      select: { id: true, name: true, email: true, role: true, expertStatus: true, facultyVerifiedAt: true, isActive: true, createdAt: true, wallet: { select: { balancePaise: true } } },
      orderBy: { createdAt: "desc" }, skip: (page - 1) * 25, take: 25,
    }),
    prisma.user.count({ where }),
    prisma.user.findMany({
      where: { expertStatus: "PENDING" },
      select: { id: true, name: true, email: true, emailVerifiedAt: true, domain: true, expertise: true, bio: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  const pages = Math.max(1, Math.ceil(total / 25));
  const query = (nextPage: number) => {
    const paramsOut = new URLSearchParams();
    if (params.q) paramsOut.set("q", params.q);
    if (params.role) paramsOut.set("role", params.role);
    if (params.active) paramsOut.set("active", params.active);
    paramsOut.set("page", String(nextPage));
    return `/admin/users?${paramsOut.toString()}`;
  };
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-3xl font-semibold">Users</h1><p className="text-sm text-muted">Sensitive authentication fields are excluded from these queries.</p></div><Button href="/api/admin/export/users" variant="secondary">Export CSV</Button></header>
      <form className="flex flex-wrap gap-2"><input name="q" defaultValue={params.q} placeholder="Name or email" className="rounded-xl border border-line bg-background px-3 py-2" /><select name="role" defaultValue={params.role ?? ""} className="rounded-xl border border-line bg-background px-3 py-2"><option value="">All roles</option>{roles.map((role) => <option key={role}>{role}</option>)}</select><select name="active" defaultValue={params.active ?? ""} className="rounded-xl border border-line bg-background px-3 py-2"><option value="">Active and inactive</option><option value="true">Active</option><option value="false">Inactive</option></select><Button type="submit" size="sm">Filter</Button></form>
      <section className="space-y-3"><h2 className="text-xl font-semibold">Mentor access requests</h2>{mentorRequests.length ? mentorRequests.map((mentor) => <Card key={mentor.id} className="space-y-2"><div><h3 className="font-semibold">{mentor.name}</h3><p className="text-sm text-muted">{mentor.email} · {mentor.emailVerifiedAt ? "Email verified" : "Email not verified"}</p><p className="text-sm">{mentor.domain || "Domain not provided"} · {mentor.expertise || "Expertise not provided"}</p>{mentor.bio ? <p className="text-sm text-muted">{mentor.bio}</p> : null}</div><MentorReviewActions userId={mentor.id} /></Card>) : <Card>No mentor requests awaiting review.</Card>}</section>
      {users.map((user) => <Card key={user.id}>
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">{user.name}</h2><p className="text-sm text-muted">{user.email} · {user.role} · {user.isActive ? "Active" : "Inactive"} · {user.expertStatus === "PENDING" ? "Mentor approval pending" : user.expertStatus}</p><p className="text-xs text-muted">Virtual wallet balance: {user.wallet?.balancePaise ?? 0} paise · Created {user.createdAt.toLocaleDateString("en-IN")}</p></div><div className="flex flex-wrap items-center gap-2"><UserActiveForm userId={user.id} active={user.isActive} />{user.role === "FACULTY" && !user.facultyVerifiedAt ? <FacultyAccountVerifyForm userId={user.id} /> : user.role === "FACULTY" ? <span className="text-xs text-success">Faculty verified</span> : null}<Link className="text-sm text-primary underline" href={`/admin/users/${user.id}/activity`}>Ledger &amp; transactions</Link></div></div>
        {user.id !== admin.id ? <UserRoleForm userId={user.id} role={user.role} /> : <p className="mt-2 text-xs text-muted">Your own role cannot be changed here.</p>}
      </Card>)}
      {!users.length ? <Card>No users match the search.</Card> : null}
      <nav className="flex justify-between text-sm"><Link href={query(Math.max(1, page - 1))} className="text-primary underline">Previous</Link><span>Page {page} / {pages}</span><Link href={query(Math.min(pages, page + 1))} className="text-primary underline">Next</Link></nav>
    </div>
  );
}
