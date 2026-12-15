import Link from "next/link";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { TransactionsCsv } from "@/components/portfolio/TransactionsCsv";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatInr } from "@/lib/utils";

export const metadata = { title: "Transactions" };

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const user = await requireUser();
  if (!user) redirect("/login");
  const { type } = await searchParams;
  const where = {
    userId: user.id,
    ...(type === "buy" ? { units: { gt: 0 } } : type === "sell" ? { units: { lt: 0 } } : {}),
  };
  const transactions = await prisma.transaction.findMany({
    where,
    include: { project: { select: { title: true } } },
    orderBy: { createdAt: "desc" },
    take: 5000,
  });
  const csvRows = transactions.map((transaction) => ({
    date: transaction.createdAt.toISOString(),
    project: transaction.project.title,
    units: transaction.units,
    unitPricePaise: transaction.unitPricePaise,
    totalPaise: transaction.totalPaise,
  }));

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-3xl font-semibold">Transactions</h1><p className="text-sm text-muted">All virtual buys and sells. Simulated values only.</p></div>
        <TransactionsCsv rows={csvRows} />
      </header>
      <nav className="flex gap-2 text-sm">
        {[["", "All"], ["buy", "Buys"], ["sell", "Sells"]].map(([value, label]) => <Link key={value} href={value ? `/portfolio/transactions?type=${value}` : "/portfolio/transactions"} aria-current={(type ?? "") === value ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-full px-3 py-2 ${(type ?? "") === value ? "button-primary-gradient text-white" : "bg-surface-raised text-muted"}`}>{label}</Link>)}
        <Link href="/portfolio/ledger" className="ml-auto rounded-full px-3 py-2 text-primary underline">Wallet ledger</Link>
      </nav>
      {transactions.length ? (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-surface-raised text-muted"><tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Project</th><th className="px-4 py-3">Units</th><th className="px-4 py-3">Unit value</th><th className="px-4 py-3">Total</th></tr></thead>
            <tbody>{transactions.map((transaction) => <tr key={transaction.id} className="border-t border-line"><td className="px-4 py-3">{transaction.createdAt.toLocaleDateString("en-IN")}</td><td className="px-4 py-3">{transaction.project.title}</td><td className="px-4 py-3">{transaction.units > 0 ? `+${transaction.units}` : transaction.units}</td><td className="px-4 py-3">{formatInr(transaction.unitPricePaise)}</td><td className={`px-4 py-3 ${transaction.totalPaise < 0 ? "text-danger" : "text-success"}`}>{formatInr(Math.abs(transaction.totalPaise))}</td></tr>)}</tbody>
          </table>
        </div>
      ) : <Card><p className="text-sm text-muted">No transactions match this filter.</p></Card>}
    </div>
  );
}
