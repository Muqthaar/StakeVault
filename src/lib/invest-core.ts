export const MAX_PROJECT_ALLOCATION_PERCENT = 30;
export const MAX_TIME_HOURS_PER_OFFER = 40;

export type MoneyInvestmentInput = {
  userId: string;
  projectId: string;
  units: number;
  balancePaise: number;
  unitValuePaise: number;
  totalUnits: number;
  soldUnits: number;
  heldUnits: number;
  maxAllocationPercent?: number;
};

export type MoneyInvestmentPlan = {
  totalPaise: number;
  maxHoldingUnits: number;
};

export type AtomicInvestmentStore = {
  debitWallet(userId: string, totalPaise: number): Promise<boolean>;
  reserveProjectUnits(
    projectId: string,
    units: number,
    totalUnits: number,
  ): Promise<boolean>;
};

export function planMoneyInvestment(
  input: MoneyInvestmentInput,
): MoneyInvestmentPlan {
  if (input.units < 1) throw new Error("Enter at least 1 project unit.");
  if (input.totalUnits < 1 || input.soldUnits < 0 || input.soldUnits > input.totalUnits) {
    throw new Error("This project has invalid unit availability.");
  }
  const availableUnits = input.totalUnits - input.soldUnits;
  if (input.units > availableUnits) {
    throw new Error(`Only ${availableUnits} project units are available.`);
  }

  const allocationPercent = input.maxAllocationPercent ?? MAX_PROJECT_ALLOCATION_PERCENT;
  const maxHoldingUnits = Math.floor((input.totalUnits * allocationPercent) / 100);
  if (maxHoldingUnits < 1) {
    throw new Error("This project does not have enough units for the minimum allocation.");
  }
  if (input.heldUnits + input.units > maxHoldingUnits) {
    throw new Error(
      `Your total holding in this project cannot exceed ${maxHoldingUnits} units (${allocationPercent}% of the project).`,
    );
  }

  const totalPaise = input.units * input.unitValuePaise;
  if (!Number.isSafeInteger(totalPaise) || totalPaise <= 0) {
    throw new Error("The investment amount is invalid.");
  }
  if (input.balancePaise < totalPaise) {
    throw new Error("You do not have enough virtual balance for this investment.");
  }
  return { totalPaise, maxHoldingUnits };
}

export async function reserveMoneyInvestment(
  store: AtomicInvestmentStore,
  input: MoneyInvestmentInput,
): Promise<MoneyInvestmentPlan> {
  const plan = planMoneyInvestment(input);
  const walletReserved = await store.debitWallet(input.userId, plan.totalPaise);
  if (!walletReserved) {
    throw new Error("You do not have enough virtual balance for this investment.");
  }

  const unitsReserved = await store.reserveProjectUnits(
    input.projectId,
    input.units,
    input.totalUnits,
  );
  if (!unitsReserved) {
    throw new Error("Another investment filled the remaining project units. Please try again.");
  }
  return plan;
}