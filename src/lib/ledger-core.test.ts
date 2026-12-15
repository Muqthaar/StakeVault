import { describe, expect, it } from "vitest";
import { ledgerMatchesWallet, ledgerNetAmount } from "./ledger-core";

describe("wallet ledger reconciliation", () => {
  it("matches the wallet delta from its opening amount", () => {
    const initialBalancePaise = 25_000;
    const amounts = [1_000_000, -125_000, -25_000, 50_000, 10_000];
    const entries: { amountPaise: number }[] = [];
    let balancePaise = initialBalancePaise;

    for (const amountPaise of amounts) {
      balancePaise += amountPaise;
      entries.push({ amountPaise });
      expect(ledgerMatchesWallet(balancePaise, initialBalancePaise, entries)).toBe(true);
    }

    expect(balancePaise - initialBalancePaise).toBe(ledgerNetAmount(entries));
    expect(ledgerMatchesWallet(balancePaise + 1, initialBalancePaise, entries)).toBe(false);
  });
});