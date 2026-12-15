import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { executeDuePledges } from "@/lib/pledges";

export async function POST(request: Request) {
  const configuredSecret = env.PLEDGE_CRON_SECRET;
  const suppliedSecret = request.headers.get("x-cron-secret") ?? "";
  if (!configuredSecret) return Response.json({ error: "Pledge scheduler is not configured." }, { status: 503 });
  const expected = Buffer.from(configuredSecret);
  const supplied = Buffer.from(suppliedSecret);
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }
  try {
    const results = await executeDuePledges();
    return Response.json({ processed: results.length, succeeded: results.filter((item) => item.success).length, skipped: results.filter((item) => !item.success).length });
  } catch {
    console.error("Could not process scheduled pledges.");
    return Response.json({ error: "Could not process pledges." }, { status: 500 });
  }
}
