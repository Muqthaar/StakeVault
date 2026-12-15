export type ValuationBreakdown = {
  milestoneProgress: number;
  updateRecency: number;
  backerCount: number;
  facultyVerification: number;
  adminRating: number;
};

export type ProjectHealthInput = {
  milestones: readonly { done: boolean; verifiedByAdmin: boolean }[];
  latestUpdateAt: Date | null;
  backerCount: number;
  facultyVerified: boolean;
  adminScores: readonly number[];
  asOf?: Date;
};

export type ProjectHealth = {
  score: number;
  breakdown: ValuationBreakdown;
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function getProjectHealthScore(input: ProjectHealthInput): ProjectHealth {
  const milestoneProgress = input.milestones.length
    ? (
        input.milestones.filter(
          (milestone) => milestone.done && milestone.verifiedByAdmin,
        ).length / input.milestones.length
      ) * 35
    : 0;

  let updateRecency = 0;
  if (input.latestUpdateAt) {
    const ageDays = Math.max(0, (input.asOf ?? new Date()).getTime() - input.latestUpdateAt.getTime()) / 86_400_000;
    updateRecency = ageDays <= 7 ? 20 : ageDays <= 30 ? 15 : ageDays <= 90 ? 8 : 0;
  }

  const backerCount = (Math.min(10, Math.max(0, input.backerCount)) / 10) * 15;
  const facultyVerification = input.facultyVerified ? 15 : 0;
  const averageAdminScore = input.adminScores.length
    ? input.adminScores.reduce((sum, score) => sum + clamp(score, 0, 100), 0) / input.adminScores.length
    : 0;
  const adminRating = (averageAdminScore / 100) * 15;
  const breakdown = {
    milestoneProgress,
    updateRecency,
    backerCount,
    facultyVerification,
    adminRating,
  };
  const total = Object.values(breakdown).reduce((sum, value) => sum + value, 0);

  return { score: Math.round(clamp(total, 0, 100)), breakdown };
}

export function suggestedUnitValuePaise({
  fundingGoalPaise,
  totalUnits,
  proposedUnitValuePaise,
}: {
  fundingGoalPaise: number;
  totalUnits: number;
  proposedUnitValuePaise?: number | null;
}): number {
  if (fundingGoalPaise > 0 && totalUnits > 0) {
    return Math.round(fundingGoalPaise / totalUnits);
  }
  return Math.max(0, proposedUnitValuePaise ?? 0);
}