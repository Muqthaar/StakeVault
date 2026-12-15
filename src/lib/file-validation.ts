import { FILE_KINDS } from "@/lib/constants";

export type UploadKind = (typeof FILE_KINDS)[number];

export const UPLOAD_POLICIES: Record<UploadKind, { maxBytes: number; mimeTypes: readonly string[]; isPrivate: boolean }> = {
  cover: { maxBytes: 5 * 1024 * 1024, mimeTypes: ["image/jpeg", "image/png", "image/webp"], isPrivate: false },
  gallery: { maxBytes: 5 * 1024 * 1024, mimeTypes: ["image/jpeg", "image/png", "image/webp"], isPrivate: false },
  "demo-video": { maxBytes: 50 * 1024 * 1024, mimeTypes: ["video/mp4", "video/webm"], isPrivate: false },
  document: { maxBytes: 10 * 1024 * 1024, mimeTypes: ["application/pdf"], isPrivate: false },
  "id-proof": { maxBytes: 5 * 1024 * 1024, mimeTypes: ["image/jpeg", "image/png", "image/webp", "application/pdf"], isPrivate: true },
  "faculty-letter": { maxBytes: 10 * 1024 * 1024, mimeTypes: ["application/pdf"], isPrivate: true },
};

function hasBytes(bytes: Uint8Array, signature: readonly number[], offset = 0) {
  return signature.every((byte, index) => bytes[offset + index] === byte);
}

export function detectMimeType(bytes: Uint8Array): string | null {
  if (hasBytes(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (hasBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (hasBytes(bytes, [0x52, 0x49, 0x46, 0x46]) && hasBytes(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  if (hasBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  if (hasBytes(bytes, [0x1a, 0x45, 0xdf, 0xa3])) return "video/webm";
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(4, 8)) === "ftyp") return "video/mp4";
  return null;
}

export function isAllowedUpload(kind: UploadKind, mimeType: string, sizeBytes: number) {
  const policy = UPLOAD_POLICIES[kind];
  return sizeBytes > 0 && sizeBytes <= policy.maxBytes && policy.mimeTypes.includes(mimeType);
}