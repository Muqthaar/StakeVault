import { describe, expect, it } from "vitest";
import { getProjectHealthScore, suggestedUnitValuePaise } from "./valuation";

describe("project health valuation", () => {
  it("scores all five factors with the requested weights", () => {
    const result = getProjectHealthScore({
      milestones: [
        { done: true, verifiedByAdmin: true },
        { done: true, verifiedByAdmin: true },
      ],
      latestUpdateAt: new Date("2026-10-01T00:00:00Z"),
      backerCount: 10,
      facultyVerified: true,
      adminScores: [100],
      asOf: new Date("2026-10-04T00:00:00Z"),
    });
    expect(result.score).toBe(100);
    expect(result.breakdown).toEqual({
      milestoneProgress: 35,
      updateRecency: 20,
      backerCount: 15,
      facultyVerification: 15,
      adminRating: 15,
    });
  });

  it("clamps incomplete health to the 0 to 100 range", () => {
    const result = getProjectHealthScore({
      milestones: [],
      latestUpdateAt: null,
      backerCount: -1,
      facultyVerified: false,
      adminScores: [200],
    });

    expect(result.score).toBe(15);
  });

  it("does not count completed milestones until an admin verifies them", () => {
    const result = getProjectHealthScore({
      milestones: [
        { done: true, verifiedByAdmin: false },
        { done: true, verifiedByAdmin: true },
      ],
      latestUpdateAt: null,
      backerCount: 0,
      facultyVerified: false,
      adminScores: [],
    });

    expect(result.breakdown.milestoneProgress).toBe(17.5);
  });

  it("suggests goal-per-unit and falls back to the owner proposal", () => {
    expect(suggestedUnitValuePaise({ fundingGoalPaise: 3_000_000, totalUnits: 300 })).toBe(10_000);
    expect(suggestedUnitValuePaise({ fundingGoalPaise: 0, totalUnits: 0, proposedUnitValuePaise: 8_000 })).toBe(8_000);
  });
});