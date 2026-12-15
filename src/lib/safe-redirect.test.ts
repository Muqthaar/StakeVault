import { describe, expect, it } from "vitest";
import { safeRedirect } from "./safe-redirect";

describe("safeRedirect", () => {
  it("allows a same-origin relative path", () => {
    expect(safeRedirect("/portfolio?tab=holdings")).toBe(
      "/portfolio?tab=holdings",
    );
  });

  it.each(["//evil.com", "/\\evil.com", "https://evil.com", "home", ""])(
    "falls back for unsafe destination %s",
    (value) => {
      expect(safeRedirect(value)).toBe("/home");
    },
  );

  it("uses the fallback when the destination is missing", () => {
    expect(safeRedirect(undefined)).toBe("/home");
  });
});