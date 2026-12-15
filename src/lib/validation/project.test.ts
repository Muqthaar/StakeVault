import { describe, expect, it } from "vitest";
import { ProjectBasicsSchema, ProjectFundingSchema, ProjectWizardSchema } from "./project";

describe("project validation", () => {
  it("accepts basics only with a valid stage and project type", () => {
    expect(ProjectBasicsSchema.safeParse({
      title: "Campus Compost",
      tagline: "",
      category: "Sustainability",
      stage: "Prototype",
      projectType: "MVP",
      investmentMode: "MONEY",
    }).success).toBe(true);
    expect(ProjectBasicsSchema.safeParse({
      title: "Campus Compost",
      category: "Sustainability",
      stage: "INVALID",
      projectType: "PRODUCT",
      investmentMode: "MONEY",
    }).success).toBe(false);
  });

  it("requires use-of-funds allocation to total 100 percent", () => {
    const parsed = ProjectFundingSchema.safeParse({
      fundingGoalRupees: 100_000,
      proposedUnitValueRupees: 100,
      totalUnits: 1000,
      minUnitsPerInvestor: 1,
      deadline: "2027-01-31",
      useOfFunds: [{ item: "Materials", percent: 70 }],
      milestones: [
        { title: "Build", targetDate: "2026-12-01", proofUrl: "" },
        { title: "Launch", targetDate: "2027-01-01", proofUrl: "" },
      ],
    });
    expect(parsed.success).toBe(false);
  });

  it("requires complete project story and team data before submission", () => {
    expect(ProjectWizardSchema.safeParse({
      title: "A short title",
      category: "Education",
      stage: "IDEA",
      projectType: "PRODUCT",
      investmentMode: "MONEY",
    }).success).toBe(false);
  });
});
