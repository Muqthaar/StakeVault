import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = env.APP_URL ?? "http://localhost:3000";
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/projects/", "/experts/"],
      disallow: ["/admin/", "/faculty/", "/api/", "/portfolio/", "/my-projects/"],
    },
    sitemap: new URL("/sitemap.xml", siteUrl).toString(),
    host: env.APP_URL,
  };
}
