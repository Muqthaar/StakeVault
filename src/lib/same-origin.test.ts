import { describe, expect, it } from "vitest";
import { isSameOriginRequest } from "./same-origin";

describe("same-origin request validation", () => {
  it("uses the browser host when Next.js exposes an internal request URL", () => {
    const request = new Request("http://localhost:3000/api/projects/view", {
      headers: {
        host: "127.0.0.1:3000",
        origin: "http://127.0.0.1:3000",
      },
    });

    expect(isSameOriginRequest(request, request.headers.get("origin"))).toBe(true);
  });

  it("uses forwarded host and protocol behind a proxy", () => {
    const request = new Request("http://internal:3000/api/projects/view", {
      headers: {
        host: "internal:3000",
        origin: "https://stakevault.example",
        "x-forwarded-host": "stakevault.example",
        "x-forwarded-proto": "https",
      },
    });

    expect(isSameOriginRequest(request, request.headers.get("origin"))).toBe(true);
  });

  it("rejects cross-origin and missing origin headers", () => {
    const request = new Request("http://localhost:3000/api/projects/view", {
      headers: { host: "localhost:3000" },
    });

    expect(isSameOriginRequest(request, "https://attacker.example")).toBe(false);
    expect(isSameOriginRequest(request, null)).toBe(false);
  });
});
