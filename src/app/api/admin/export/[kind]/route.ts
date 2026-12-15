import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

function csvCell(value: string | number | null) {
  const text = String(value ?? "");
  const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

export async function GET(_request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return Response.json({ error: "Admin access required." }, { status: 403 });
  const { kind } = await params;
  const parsedKind = z.enum(["users", "transactions", "projects"]).safeParse(kind);
  if (!parsedKind.success) {
    return Response.json({ error: "Unknown export type." }, { status: 404 });
  }
  let rows: Array<Array<string | number | null>> = [];
  if (kind === "users") {
    const users = await prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true, expertStatus: true, isActive: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
    rows = [["ID", "Name", "Email", "Role", "Expert status", "Active", "Created"], ...users.map((user) => [user.id, user.name, user.email, user.role, user.expertStatus, user.isActive ? "yes" : "no", user.createdAt.toISOString()])];
  } else if (kind === "transactions") {
    const transactions = await prisma.transaction.findMany({
      include: { project: { select: { title: true } }, user: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
    });
    rows = [["ID", "User", "Email", "Project", "Units", "Unit value paise", "Total paise", "Created"], ...transactions.map((row) => [row.id, row.user.name, row.user.email, row.project.title, row.units, row.unitPricePaise, row.totalPaise, row.createdAt.toISOString()])];
  } else {
    const projects = await prisma.project.findMany({
      select: { id: true, title: true, slug: true, category: true, stage: true, status: true, fundingGoalPaise: true, unitValuePaise: true, soldUnits: true, totalUnits: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
    rows = [["ID", "Title", "Slug", "Category", "Stage", "Status", "Goal paise", "Unit value paise", "Sold units", "Total units", "Created"], ...projects.map((project) => [project.id, project.title, project.slug, project.category, project.stage, project.status, project.fundingGoalPaise, project.unitValuePaise, project.soldUnits, project.totalUnits, project.createdAt.toISOString()])];
  }
  try {
    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        action: "ADMIN_CSV_EXPORT",
        targetType: "EXPORT",
        targetId: kind,
        after: JSON.stringify({ rowCount: rows.length - 1 }),
      },
    });
  } catch {
    return Response.json({ error: "Could not record the export audit event." }, { status: 500 });
  }
  const body = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="stakevault-${kind}.csv"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
