import { prisma } from "@/lib/prisma";
import { MAX_PROJECT_ALLOCATION_PERCENT } from "@/lib/invest-core";
import { SIGNUP_BONUS_PAISE } from "@/lib/constants";
import { CATEGORIES } from "@/lib/utils";

export const DEFAULT_SETTING_VALUES = {
  startingWalletPaise: String(SIGNUP_BONUS_PAISE),
  investorCapPercent: String(MAX_PROJECT_ALLOCATION_PERCENT),
  categories: CATEGORIES.join("\n"),
  maintenanceBanner: "",
} as const;

export async function getSettingValues() {
  const rows = await prisma.setting.findMany();
  return {
    ...DEFAULT_SETTING_VALUES,
    ...Object.fromEntries(rows.map((row) => [row.key, row.value])),
  };
}

export async function getNumericSetting(key: "startingWalletPaise" | "investorCapPercent") {
  const fallback = Number(DEFAULT_SETTING_VALUES[key]);
  const row = await prisma.setting.findUnique({ where: { key }, select: { value: true } });
  const value = Number(row?.value);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}
