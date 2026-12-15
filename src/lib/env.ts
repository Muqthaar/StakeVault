import { z } from "zod";

const optionalValue = (schema: z.ZodType<string>) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

const environmentSchema = z.object({
  DATABASE_URL: z.preprocess(
    (value) => (typeof value === "string" ? value : ""),
    z.string().min(1, "DATABASE_URL is required."),
  ),
  AUTH_SECRET: z.preprocess(
    (value) => (typeof value === "string" ? value : ""),
    z
      .string()
      .min(1, "AUTH_SECRET is required; no fallback is configured.")
      .refine(
        (value) => process.env.NODE_ENV !== "production" || value.length >= 32,
        "AUTH_SECRET must be at least 32 characters in production.",
      ),
  ),
  APP_URL: optionalValue(z.string().url()),
  RESEND_API_KEY: optionalValue(z.string().min(1)),
  EMAIL_FROM: optionalValue(z.string().email()),
  PLEDGE_CRON_SECRET: optionalValue(z.string().min(32)),
  STORAGE_BACKEND: z.preprocess(
    (value) => (typeof value === "string" && value ? value : "local"),
    z.enum(["local", "supabase"]),
  ),
  SUPABASE_URL: optionalValue(z.string().url()),
  SUPABASE_SERVICE_ROLE_KEY: optionalValue(z.string().min(1)),
  SUPABASE_STORAGE_BUCKET: optionalValue(z.string().min(1).max(100)),
});

const result = environmentSchema.safeParse(process.env);

if (
  result.success &&
  process.env.NODE_ENV === "production" &&
  process.env.NEXT_PHASE !== "phase-production-build"
) {
  const missingEmailSettings = [
    ["APP_URL", result.data.APP_URL],
    ["RESEND_API_KEY", result.data.RESEND_API_KEY],
    ["EMAIL_FROM", result.data.EMAIL_FROM],
  ]
    .filter(([, value]) => !value)
    .map(([name]) => name);
  if (missingEmailSettings.length) {
    throw new Error(
      `Invalid environment configuration: production email verification requires ${missingEmailSettings.join(", ")}.`,
    );
  }
}

if (!result.success) {
  const issues = result.error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration: ${issues}`);
}

if (
  result.data.STORAGE_BACKEND === "supabase" &&
  (!result.data.SUPABASE_URL ||
    !result.data.SUPABASE_SERVICE_ROLE_KEY ||
    !result.data.SUPABASE_STORAGE_BUCKET)
) {
  throw new Error(
    "Invalid environment configuration: Supabase storage requires SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and SUPABASE_STORAGE_BUCKET.",
  );
}

export const env = result.data;