import { notFound, redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { formatInr } from "@/lib/utils";
import { z } from "zod";

export default async function AdminUserActivityPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  if (!admin) redirect("/login");
  const { id } = await params;
  const parsedId = z.string().min(1).max(128).safeParse(id);
  if (!parsedId.success) notFound();
  const user = await prisma.user.findUnique({ where: { id: parsedId.data }, select: { id: true, name: true, email: true } });
  if (!user) notFound();
  const [ledger, transactions] = await Promise.all([
    prisma.ledgerEntry.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 500, select: { id: true, type: true, amountPaise: true, balanceAfterPaise: true, refType: true, createdAt: true } }),
    prisma.transaction.findMany({ where: { userId: user.id }, include: { project: { select: { title: true } } }, orderBy: { createdAt: "desc" }, take: 500 }),
  ]);
  return <div className="space-y-4"><h1 className="text-3xl font-semibold">Read-only activity: {user.name}</h1><p className="text-sm text-muted">{user.email}</p><Card><h2 className="font-semibold">Wallet ledger</h2><div className="mt-3 space-y-2">{ledger.map((entry) => <p key={entry.id} className="text-sm">{entry.createdAt.toLocaleString("en-IN")} · {entry.type} · {formatInr(entry.amountPaise)} · balance {formatInr(entry.balanceAfterPaise)} · {entry.refType ?? "—"}</p>)}</div></Card><Card><h2 className="font-semibold">Transactions</h2><div className="mt-3 space-y-2">{transactions.map((transaction) => <p key={transaction.id} className="text-sm">{transaction.createdAt.toLocaleString("en-IN")} · {transaction.project.title} · {transaction.units} units · {formatInr(transaction.totalPaise)}</p>)}</div></Card></div>;
}
