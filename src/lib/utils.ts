import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatInr(paise: number) {
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(rupees);
}

export function formatInrPrecise(paise: number) {
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(rupees);
}

export function rupeesToPaise(rupees: number) {
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number) {
  return paise / 100;
}

export function formatPct(value: number) {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

export const CATEGORIES = [
  "Technology",
  "Sustainability",
  "Healthcare",
  "Education",
  "Social Impact",
  "Other",
] as const;

export const STAGES = ["Idea", "Prototype", "MVP", "Beta"] as const;

export { USER_ROLES } from "./constants";
export const PROJECT_TYPES = ["IDEA", "STARTUP", "RESEARCH", "COMMUNITY", "MVP"] as const;
export const INVESTMENT_MODES = ["MONEY", "TIME", "BOTH"] as const;

export const STATUS_LABEL: Record<string, string> = {
  DRAFT: "Draft",
  PENDING: "Pending review",
  APPROVED: "Verified Project",
  FUNDING_CLOSED: "Funding closed",
  COMPLETED: "Completed",
  REJECTED: "Rejected",
  CHANGES_REQUESTED: "Changes requested",
  SUSPENDED: "Suspended",
};
