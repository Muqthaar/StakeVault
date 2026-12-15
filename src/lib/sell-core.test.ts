import { describe, expect, it } from "vitest";
import { planMoneySale, reserveMoneySale, type AtomicMoneySaleStore, type MoneySaleInput } from "./sell-core";

const saleInput: MoneySaleInput = {
  units: 2,
  heldUnits: 4,
  investedPaise: 10_000,
  unitValuePaise: 6_000,
  now: new Date("2026-10-26T00:00:00.000Z"),
};

describe("money sale core", () => {
  it("calculates proceeds and proportional cost basis", () => {
    expect(planMoneySale(saleInput)).toEqual({ totalPaise: 12_000, basisPaise: 5_000 });
  });

  it("rejects overselling and a sale inside the 24-hour lock", () => {
    expect(() => planMoneySale({ ...saleInput, units: 5 })).toThrow("do not hold enough");
    expect(() => planMoneySale({
      ...saleInput,
      lastPurchaseAt: new Date("2026-10-25T12:00:01.000Z"),
    })).toThrow("within 24 hours");
  });

  it("allows only one concurrent sell to reserve the same units", async () => {
    let availableUnits = 2;
    let walletPaise = 0;
    const store: AtomicMoneySaleStore = {
      async reserveSale(_input, plan) {
        if (availableUnits < saleInput.units) return false;
        availableUnits -= saleInput.units;
        walletPaise += plan.totalPaise;
        return true;
      },
    };
    const results = await Promise.allSettled([
      reserveMoneySale(store, saleInput),
      reserveMoneySale(store, saleInput),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(availableUnits).toBe(0);
    expect(walletPaise).toBe(12_000);
  });
});
