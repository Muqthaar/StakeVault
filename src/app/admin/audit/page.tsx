import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

export const metadata = { title: "Audit log" };

export default async function AdminAuditPage({ searchParams }: { searchParams: Promise<{ q?: string; targetType?: string; page?: string }> }) {
  const admin = await requireAdmin();
  if (!admin) redirect("/login");
  const params = await searchParams;
  const page = Math.max(1, Math.min(1000, Number.parseInt(params.page || "1", 10) || 1));
  const query = params.q?.trim().slice(0, 80);
  const where = {
    ...(params.targetType?.trim() ? { targetType: params.targetType.trim().slice(0, 40) } : {}),
    ...(query ? { OR: [{ action: { contains: query } }, { targetId: { contains: query } }] } : {}),
  };
  const [entries, total] = await Promise.all([
    prisma.auditLog.findMany({
      where, include: { actor: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" }, skip: (page - 1) * 50, take: 50,
    }),
    prisma.auditLog.count({ where }),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / 50));
  const pageHref = (nextPage: number) => {
    const next = new URLSearchParams();
    if (query) next.set("q", query);
    if (params.targetType) next.set("targetType", params.targetType);
    next.set("page", String(nextPage));
    return `/admin/audit?${next.toString()}`;
  };
  return (
    <div className="space-y-4">
      <header><h1 className="text-3xl font-semibold">Audit log</h1><p className="text-sm text-muted">Append-only, read-only administrative history.</p></header>
      <form className="flex flex-wrap gap-2"><input name="q" defaultValue={query} placeholder="Action or target ID" className="min-h-11 rounded-xl border border-line bg-background px-3 py-2" /><input name="targetType" defaultValue={params.targetType} placeholder="Target type" className="min-h-11 rounded-xl border border-line bg-background px-3 py-2" /><button className="min-h-11 rounded-xl button-primary-gradient px-4 py-2 text-sm font-semibold text-white">Filter</button></form>
      {entries.map((entry) => <Card key={entry.id}><div className="flex flex-wrap justify-between gap-2"><p className="font-semibold">{entry.action} · {entry.targetType}</p><time className="text-xs text-muted">{entry.createdAt.toLocaleString("en-IN")}</time></div><p className="mt-1 text-sm text-muted">Actor: {entry.actor?.name ?? "System"}{entry.actor ? ` (${entry.actor.email})` : ""} · Target: {entry.targetId}{entry.ip ? ` · IP ${entry.ip}` : ""}</p><div className="mt-3 grid gap-3 sm:grid-cols-2"><section><h2 className="text-xs font-semibold uppercase text-muted">Before</h2><pre className="mt-1 overflow-x-auto whitespace-pre-wrap text-xs">{entry.before ?? "—"}</pre></section><section><h2 className="text-xs font-semibold uppercase text-muted">After</h2><pre className="mt-1 overflow-x-auto whitespace-pre-wrap text-xs">{entry.after ?? "—"}</pre></section></div></Card>)}
      {!entries.length ? <Card>No audit events match the filter.</Card> : null}
      <nav className="flex items-center justify-between"><Button href={pageHref(Math.max(1, page - 1))} variant="secondary" size="sm" disabled={page <= 1}>Previous</Button><span className="text-sm text-muted">Page {page} of {pageCount}</span><Button href={pageHref(Math.min(pageCount, page + 1))} variant="secondary" size="sm" disabled={page >= pageCount}>Next</Button></nav>
      <Link href="/admin" className="text-sm text-primary underline">Back to overview</Link>
    </div>
  );
}
