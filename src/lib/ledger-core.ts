export type LedgerAmount = { amountPaise: number };

export function ledgerNetAmount(entries: readonly LedgerAmount[]) {
  return entries.reduce((total, entry) => total + entry.amountPaise, 0);
}

export function ledgerMatchesWallet(
  balancePaise: number,
  initialBalancePaise: number,
  entries: readonly LedgerAmount[],
) {
  return ledgerNetAmount(entries) === balancePaise - initialBalancePaise;
}