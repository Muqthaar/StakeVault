import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = env.APP_URL ?? "http://localhost:3000";
  const projects = await prisma.project.findMany({
    where: { status: "APPROVED" },
    select: { slug: true, updatedAt: true },
    orderBy: { updatedAt: "desc" },
    take: 5000,
  });
  const staticRoutes = ["", "/about", "/projects", "/experts", "/rules", "/privacy"].map((path) => ({
    url: new URL(path || "/", baseUrl).toString(),
    lastModified: new Date(),
    changeFrequency: path === "/projects" ? "daily" as const : "monthly" as const,
  }));
  return [
    ...staticRoutes,
    ...projects.map((project) => ({
      url: new URL(`/projects/${encodeURIComponent(project.slug)}`, baseUrl).toString(),
      lastModified: project.updatedAt,
      changeFrequency: "weekly" as const,
    })),
  ];
}
