import { describe, expect, it } from "vitest";
import { detectMimeType, isAllowedUpload } from "./file-validation";

describe("file upload magic-byte validation", () => {
  it.each([
    [new Uint8Array([0xff, 0xd8, 0xff, 0x00]), "image/jpeg"],
    [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "image/png"],
    [new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]), "image/webp"],
    [new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]), "application/pdf"],
    [new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]), "video/webm"],
    [new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32]), "video/mp4"],
  ])("detects %s from its signature", (bytes, mimeType) => {
    expect(detectMimeType(bytes)).toBe(mimeType);
  });

  it("rejects unknown and SVG signatures", () => {
    expect(detectMimeType(new TextEncoder().encode("<svg xmlns=\"http://www.w3.org/2000/svg\"/>"))).toBeNull();
  });

  it("enforces kind allowlists and file-size limits", () => {
    expect(isAllowedUpload("cover", "image/png", 5 * 1024 * 1024)).toBe(true);
    expect(isAllowedUpload("cover", "image/png", 5 * 1024 * 1024 + 1)).toBe(false);
    expect(isAllowedUpload("id-proof", "application/pdf", 5 * 1024 * 1024)).toBe(true);
    expect(isAllowedUpload("id-proof", "image/svg+xml", 100)).toBe(false);
    expect(isAllowedUpload("document", "application/pdf", 10 * 1024 * 1024 + 1)).toBe(false);
  });
});