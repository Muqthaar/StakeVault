import { describe, expect, it } from "vitest";
import { getPublicImageSource } from "./public-image";

describe("public image source allowlist", () => {
  it("accepts local project artwork, public file routes, and the configured image host", () => {
    expect(getPublicImageSource("/api/files/cuid-file_123")).toBe("/api/files/cuid-file_123");
    expect(getPublicImageSource("/project-images/smartroute.svg")).toBe("/project-images/smartroute.svg");
    expect(getPublicImageSource("/project-images/farmsense.svg")).toBe("/project-images/farmsense.svg");
    expect(getPublicImageSource("/project-images/solarpulse-monitor.svg")).toBe("/project-images/solarpulse-monitor.svg");
    expect(getPublicImageSource("/project-images/carelink-campus.svg")).toBe("/project-images/carelink-campus.svg");
    expect(getPublicImageSource("/project-images/skillspring-labs.svg")).toBe("/project-images/skillspring-labs.svg");
    expect(getPublicImageSource("https://images.unsplash.com/photo.jpg?w=800")).toBe(
      "https://images.unsplash.com/photo.jpg?w=800",
    );
  });

  it("rejects non-HTTPS, unapproved hosts, and malformed local paths", () => {
    expect(getPublicImageSource("http://images.unsplash.com/photo.jpg")).toBeNull();
    expect(getPublicImageSource("https://evil.example/photo.jpg")).toBeNull();
    expect(getPublicImageSource("javascript:alert(1)")).toBeNull();
    expect(getPublicImageSource("/api/files/../private")).toBeNull();
  });
});
