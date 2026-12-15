import { ImageResponse } from "next/og";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const alt = "StakeVault student project";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = await prisma.project.findFirst({
    where: { OR: [{ slug: id }, { id }], status: "APPROVED" },
    select: { title: true, tagline: true, category: true },
  });
  const title = project?.title ?? "Student-built projects";
  const tagline = project?.tagline ?? "Discover, explore, and virtually back ambitious ideas.";
  const category = project?.category ?? "StakeVault";

  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, color: "#E8ECFF", background: "linear-gradient(135deg,#0B1020 0%,#312471 54%,#0F524F 100%)", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 28, color: "#C7D2FE" }}>
        <span style={{ padding: "10px 18px", borderRadius: 999, background: "rgba(255,255,255,.12)" }}>StakeVault</span>
        <span>Simulated values only</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ fontSize: 26, color: "#5EEAD4" }}>{category}</div>
        <div style={{ fontSize: 66, fontWeight: 700, lineHeight: 1.08, maxWidth: 1000 }}>{title}</div>
        <div style={{ fontSize: 30, color: "#C7D2FE", maxWidth: 980 }}>{tagline}</div>
      </div>
      <div style={{ fontSize: 22, color: "#A5B4FC" }}>A student project marketplace · No real payments</div>
    </div>,
    size,
  );
}
