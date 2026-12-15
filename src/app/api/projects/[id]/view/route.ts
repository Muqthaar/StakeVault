import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isSameOriginRequest } from "@/lib/same-origin";

const projectIdSchema = z.string().min(1).max(128);
const viewWindowMs = 10 * 60 * 1000;
// Use a shared store for this throttle when deploying multiple app instances.
const recentViews = new Map<string, number>();

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const origin = request.headers.get("origin");
  if (!origin) return Response.json({ error: "Request origin is required." }, { status: 403 });
  if (!isSameOriginRequest(request, origin)) {
    return Response.json({ error: "Cross-origin view requests are not allowed." }, { status: 403 });
  }

  const { id } = await params;
  const parsedId = projectIdSchema.safeParse(id);
  if (!parsedId.success) return Response.json({ error: "Invalid project." }, { status: 400 });
  const project = await prisma.project.findFirst({
    where: { OR: [{ id: parsedId.data }, { slug: parsedId.data }], status: "APPROVED" },
    select: { id: true },
  });
  if (!project) return Response.json({ error: "Project not found." }, { status: 404 });

  const now = Date.now();
  for (const [key, timestamp] of recentViews) {
    if (now - timestamp >= viewWindowMs) recentViews.delete(key);
  }
  const ip = (request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown").slice(0, 128);
  const key = `${ip}:${project.id}`;
  if ((recentViews.get(key) ?? 0) > now - viewWindowMs) return new Response(null, { status: 204 });
  if (recentViews.size >= 50_000) {
    const oldestKey = recentViews.keys().next().value;
    if (oldestKey) recentViews.delete(oldestKey);
  }
  recentViews.set(key, now);

  try {
    await prisma.$transaction([
      prisma.projectView.create({ data: { projectId: project.id } }),
      prisma.project.update({ where: { id: project.id }, data: { viewCount: { increment: 1 } } }),
    ]);
  } catch {
    recentViews.delete(key);
    console.error("Could not save project view.");
    return Response.json({ error: "Could not record project view." }, { status: 500 });
  }
  return new Response(null, { status: 204 });
}
