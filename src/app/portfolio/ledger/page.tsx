import { redirect } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatInr } from "@/lib/utils";

export const metadata = { title: "Wallet ledger" };

export default async function WalletLedgerPage() {
  const user = await requireUser();
  if (!user) redirect("/login");
  const entries = await prisma.ledgerEntry.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 200 });
  return (
    <div className="space-y-5">
      <header><h1 className="text-3xl font-semibold">Wallet ledger</h1><p className="text-sm text-muted">Append-only history of simulated wallet movements.</p></header>
      {entries.length ? entries.map((entry) => (
        <Card key={entry.id} className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="font-semibold">{entry.type.replaceAll("_", " ")}</p><time className="text-xs text-muted">{entry.createdAt.toLocaleString("en-IN")}</time></div>
          <div className="text-right"><p className={entry.amountPaise >= 0 ? "text-success" : "text-danger"}>{entry.amountPaise >= 0 ? "+" : "−"}{formatInr(Math.abs(entry.amountPaise))}</p><p className="text-xs text-muted">Balance {formatInr(entry.balanceAfterPaise)}</p></div>
        </Card>
      )) : <Card><p className="text-sm text-muted">No wallet activity yet.</p></Card>}
    </div>
  );
}
