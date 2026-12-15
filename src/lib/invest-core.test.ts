import { describe, expect, it } from "vitest";
import {
  planMoneyInvestment,
  reserveMoneyInvestment,
  type AtomicInvestmentStore,
  type MoneyInvestmentInput,
} from "./invest-core";

const baseInput: MoneyInvestmentInput = {
  userId: "member-1",
  projectId: "project-1",
  units: 1,
  balancePaise: 10_000,
  unitValuePaise: 1_000,
  totalUnits: 10,
  soldUnits: 0,
  heldUnits: 0,
};

describe("money investment core", () => {
  it("rejects insufficient funds", () => {
    expect(() =>
      planMoneyInvestment({ ...baseInput, balancePaise: 999 }),
    ).toThrow("not have enough virtual balance");
  });

  it("rejects an investment that would oversell the project", () => {
    expect(() =>
      planMoneyInvestment({ ...baseInput, soldUnits: 10 }),
    ).toThrow("Only 0 project units are available");
  });

  it("does not allow a small project allocation to exceed the 30 percent cap", () => {
    expect(() =>
      planMoneyInvestment({ ...baseInput, totalUnits: 3 }),
    ).toThrow("does not have enough units");
  });

  it("does not allow parallel reservations to overspend a wallet", async () => {
    let balancePaise = 10_000;
    let soldUnits = 0;
    const store: AtomicInvestmentStore = {
      async debitWallet(_userId, totalPaise) {
        if (balancePaise < totalPaise) return false;
        balancePaise -= totalPaise;
        return true;
      },
      async reserveProjectUnits(_projectId, units, totalUnits) {
        if (soldUnits + units > totalUnits) return false;
        soldUnits += units;
        return true;
      },
    };
    const request = { ...baseInput, units: 1, unitValuePaise: 7_000 };

    const results = await Promise.allSettled([
      reserveMoneyInvestment(store, request),
      reserveMoneyInvestment(store, request),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(balancePaise).toBe(3_000);
    expect(soldUnits).toBe(1);
  });
});