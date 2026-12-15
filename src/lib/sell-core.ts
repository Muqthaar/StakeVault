export type MoneySaleInput = {
  units: number;
  heldUnits: number;
  investedPaise: number;
  unitValuePaise: number;
  lastPurchaseAt?: Date | null;
  now?: Date;
};

export type MoneySalePlan = {
  totalPaise: number;
  basisPaise: number;
};

export function planMoneySale(input: MoneySaleInput): MoneySalePlan {
  if (!Number.isSafeInteger(input.units) || input.units < 1) {
    throw new Error("Enter at least 1 unit to sell.");
  }
  if (!Number.isSafeInteger(input.heldUnits) || input.heldUnits < input.units) {
    throw new Error("You do not hold enough units to sell.");
  }
  if (!Number.isSafeInteger(input.investedPaise) || input.investedPaise < 0) {
    throw new Error("The holding cost basis is invalid.");
  }
  if (!Number.isSafeInteger(input.unitValuePaise) || input.unitValuePaise <= 0) {
    throw new Error("The sale amount is invalid.");
  }
  const now = input.now ?? new Date();
  if (input.lastPurchaseAt && now.getTime() - input.lastPurchaseAt.getTime() < 24 * 60 * 60 * 1000) {
    throw new Error("Units cannot be sold within 24 hours of purchase.");
  }
  const totalPaise = input.units * input.unitValuePaise;
  const basisPaise = Math.round((input.investedPaise * input.units) / input.heldUnits);
  if (!Number.isSafeInteger(totalPaise) || totalPaise <= 0 || basisPaise > input.investedPaise) {
    throw new Error("The sale amount is invalid.");
  }
  return { totalPaise, basisPaise };
}

export interface AtomicMoneySaleStore {
  reserveSale(input: MoneySaleInput, plan: MoneySalePlan): Promise<boolean>;
}

export async function reserveMoneySale(store: AtomicMoneySaleStore, input: MoneySaleInput) {
  const plan = planMoneySale(input);
  if (!(await store.reserveSale(input, plan))) {
    throw new Error("Your holding changed. Refresh and try again.");
  }
  return plan;
}
