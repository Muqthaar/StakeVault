import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { storage } from "@/lib/storage";

const fileIdSchema = z.string().min(1).max(128);

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const parsedId = fileIdSchema.safeParse(id);
  if (!parsedId.success) return new Response("Not found", { status: 404 });

  const file = await prisma.file.findUnique({
    where: { id: parsedId.data },
    include: {
      projectAssets: {
        select: { project: { select: { ownerId: true, facultyAssigneeId: true, facultyVerifiedById: true } } },
      },
      memberProofs: {
        select: { project: { select: { ownerId: true, facultyAssigneeId: true, facultyVerifiedById: true } } },
      },
      milestoneProofs: {
        select: { project: { select: { ownerId: true, facultyAssigneeId: true, facultyVerifiedById: true } } },
      },
    },
  });
  if (!file) return new Response("Not found", { status: 404 });

  if (file.isPrivate) {
    const user = await requireUser();
    if (!user) return new Response("Not found", { status: 404 });
    const linkedProjects = [
      ...file.projectAssets.map((asset) => asset.project),
      ...file.memberProofs.map((member) => member.project),
      ...file.milestoneProofs.map((milestone) => milestone.project),
    ];
    const isOwner = file.ownerId === user.id || linkedProjects.some((project) => project.ownerId === user.id);
    const isAdmin = user.role === "ADMIN";
    const isAssignedFaculty = user.role === "FACULTY" && linkedProjects.some(
      (project) => project.facultyAssigneeId === user.id || project.facultyVerifiedById === user.id,
    );
    if (!isOwner && !isAdmin && !isAssignedFaculty) {
      return new Response("Forbidden", { status: 403 });
    }
  }

  const etag = `"${file.storageKey}"`;
  const isPublic = !file.isPrivate;
  const headers = new Headers({
    "Content-Type": file.mimeType,
    "Content-Disposition": "inline",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": isPublic ? "public, max-age=31536000, immutable" : "private, no-store",
    ETag: etag,
  });
  if (isPublic && request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }

  const stream = await storage.getStream(file.storageKey);
  if (!stream) return new Response("Not found", { status: 404 });
  return new Response(stream, { headers });
}