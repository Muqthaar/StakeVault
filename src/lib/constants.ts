export const PROJECT_STATUSES = [
  "DRAFT",
  "PENDING",
  "CHANGES_REQUESTED",
  "APPROVED",
  "FUNDING_CLOSED",
  "COMPLETED",
  "REJECTED",
  "SUSPENDED",
] as const;

export const USER_ROLES = ["MEMBER", "EXPERT", "ADMIN", "FACULTY"] as const;
export const USER_TYPES = ["STUDENT", "TEACHER", "PUBLIC"] as const;
export const EXPERT_STATUSES = ["NONE", "PENDING", "APPROVED", "REJECTED"] as const;

export const LEDGER_ENTRY_TYPES = [
  "SIGNUP_BONUS",
  "INVEST",
  "SELL",
  "REFUND",
  "ADJUSTMENT",
] as const;

export const TIME_OFFER_STATUSES = ["PENDING", "ACCEPTED", "DECLINED"] as const;
export const COMMENT_STATUSES = ["VISIBLE", "HIDDEN", "REMOVED"] as const;
export const REPORT_STATUSES = ["OPEN", "RESOLVED", "REJECTED"] as const;
export const FILE_KINDS = ["cover", "gallery", "demo-video", "document", "id-proof", "faculty-letter"] as const;

export const INITIAL_WALLET_BALANCE_PAISE = 0;
export const SIGNUP_BONUS_PAISE = 1_000_000;