import { prisma } from "@/lib/prisma";
import { ledgerMatchesWallet, ledgerNetAmount } from "@/lib/ledger-core";

async function main() {
  const wallets = await prisma.wallet.findMany({
    select: { id: true, userId: true, balancePaise: true, initialBalancePaise: true },
    orderBy: { userId: "asc" },
  });
  const totals = await prisma.ledgerEntry.groupBy({
    by: ["userId"],
    _sum: { amountPaise: true },
  });
  const totalsByUser = new Map(totals.map((row) => [row.userId, row._sum.amountPaise ?? 0]));
  let initializedLegacyBaselines = 0;
  const discrepancies: string[] = [];

  for (const wallet of wallets) {
    let initialBalancePaise = wallet.initialBalancePaise;
    const ledgerTotal = totalsByUser.get(wallet.userId) ?? 0;
    if (ledgerTotal === 0 && initialBalancePaise === 0 && wallet.balancePaise > 0) {
      const initialized = await prisma.wallet.updateMany({
        where: {
          id: wallet.id,
          balancePaise: wallet.balancePaise,
          initialBalancePaise: 0,
        },
        data: { initialBalancePaise: wallet.balancePaise },
      });
      if (initialized.count === 1) {
        initialBalancePaise = wallet.balancePaise;
        initializedLegacyBaselines += 1;
      }
    }

    if (!ledgerMatchesWallet(wallet.balancePaise, initialBalancePaise, [{ amountPaise: ledgerTotal }])) {
      discrepancies.push(
        `${wallet.userId}: wallet delta ${wallet.balancePaise - initialBalancePaise} paise, ledger ${ledgerNetAmount([{ amountPaise: ledgerTotal }])} paise`,
      );
    }
  }

  if (initializedLegacyBaselines) {
    console.info(`Initialized opening balances for ${initializedLegacyBaselines} pre-ledger wallets.`);
  }
  if (discrepancies.length) {
    console.error(`Ledger reconciliation failed for ${discrepancies.length} wallet(s):`);
    for (const discrepancy of discrepancies) console.error(discrepancy);
    process.exitCode = 1;
    return;
  }
  console.info(`Ledger reconciliation passed for ${wallets.length} wallet(s).`);
}

main()
  .catch(() => {
    console.error("Ledger reconciliation could not complete.");
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());