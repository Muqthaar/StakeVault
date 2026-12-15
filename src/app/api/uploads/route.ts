import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireVerifiedUser } from "@/lib/auth";
import { FILE_KINDS } from "@/lib/constants";
import { detectMimeType, isAllowedUpload, UPLOAD_POLICIES } from "@/lib/file-validation";
import { storage } from "@/lib/storage";

const MAX_REQUEST_BYTES = 51 * 1024 * 1024;
const uploadRequestSchema = z.object({ kind: z.enum(FILE_KINDS) });

function isFile(value: FormDataEntryValue | null): value is File {
  return typeof value === "object" && value !== null && "arrayBuffer" in value && "size" in value;
}

function errorResponse(error: string, status: number) {
  return Response.json({ error }, { status });
}

async function readBoundedBody(request: Request, maxBytes: number) {
  if (!request.body) throw new Error("Missing upload body.");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        throw new Error("Upload is larger than the allowed request size.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, totalBytes);
}

export async function POST(request: Request) {
  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > MAX_REQUEST_BYTES) {
    return errorResponse("Upload is larger than the allowed request size.", 413);
  }

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).origin !== new URL(request.url).origin) {
        return errorResponse("Cross-origin upload requests are not allowed.", 403);
      }
    } catch {
      return errorResponse("Invalid request origin.", 400);
    }
  }

  const user = await requireVerifiedUser();
  if (!user) return errorResponse("Sign in and verify your email before uploading.", 401);

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("multipart/form-data;")) {
    return errorResponse("Expected a multipart file upload.", 400);
  }

  let formData: FormData;
  try {
    const boundedBody = await readBoundedBody(request, MAX_REQUEST_BYTES);
    const boundedRequest = new Request(request.url, {
      method: "POST",
      headers: { "Content-Type": contentType },
      body: boundedBody,
    });
    formData = await boundedRequest.formData();
  } catch (error) {
    if (error instanceof Error && error.message === "Upload is larger than the allowed request size.") {
      return errorResponse(error.message, 413);
    }
    return errorResponse("Expected a multipart file upload.", 400);
  }

  const parsed = uploadRequestSchema.safeParse({ kind: formData.get("kind") });
  const file = formData.get("file");
  if (!parsed.success || !isFile(file)) {
    return errorResponse("Choose a valid file and upload kind.", 400);
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const mimeType = detectMimeType(bytes);
  if (!mimeType || !isAllowedUpload(parsed.data.kind, mimeType, bytes.byteLength)) {
    return errorResponse("This file type or size is not allowed.", 415);
  }

  const storageKey = randomUUID();
  try {
    await storage.put(storageKey, bytes);
  } catch (error) {
    try {
      await storage.delete(storageKey);
    } catch (cleanupError) {
      console.error(
        "Could not clean up a failed upload write.",
        cleanupError instanceof Error ? cleanupError.name : "UnknownError",
      );
    }
    console.error(
      "Could not write uploaded file to the configured storage backend.",
      error instanceof Error ? error.name : "UnknownError",
    );
    return errorResponse("The upload could not be saved.", 500);
  }

  let storedFile: { id: string };
  try {
    storedFile = await prisma.file.create({
      data: {
        ownerId: user.id,
        kind: parsed.data.kind,
        mimeType,
        sizeBytes: bytes.byteLength,
        storageKey,
        isPrivate: UPLOAD_POLICIES[parsed.data.kind].isPrivate,
      },
      select: { id: true },
    });
  } catch (error) {
    try {
      await storage.delete(storageKey);
    } catch (cleanupError) {
      console.error(
        "Could not clean up an unregistered upload.",
        cleanupError instanceof Error ? cleanupError.name : "UnknownError",
      );
    }
    console.error(
      "Could not register uploaded file metadata.",
      error instanceof Error ? error.name : "UnknownError",
    );
    return errorResponse("The upload could not be saved.", 500);
  }

  return Response.json(
    { fileId: storedFile.id, url: `/api/files/${storedFile.id}` },
    { status: 201 },
  );
}