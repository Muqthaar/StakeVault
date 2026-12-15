import { z } from "zod";
import { INVESTMENT_MODES, PROJECT_TYPES, STAGES } from "@/lib/utils";

const optionalText = (max: number) => z.string().trim().max(max).default("");
const optionalUrl = z.string().trim().max(2048).url().or(z.literal(""));

export const ProjectBasicsSchema = z.object({
  title: z.string().trim().min(3, "Enter at least 3 characters.").max(100),
  tagline: optionalText(180),
  category: z.string().trim().min(2).max(80),
  stage: z.enum(STAGES),
  projectType: z.enum(PROJECT_TYPES),
  investmentMode: z.enum(INVESTMENT_MODES),
});

export const ProjectStorySchema = z.object({
  problem: z.string().trim().min(12, "Describe the problem in at least 12 characters.").max(3000),
  solution: z.string().trim().min(12, "Describe the solution in at least 12 characters.").max(3000),
  targetUsers: z.string().trim().min(8, "Describe the target users.").max(1500),
  description: z.string().trim().min(20, "Add at least 20 characters.").max(6000),
  uniqueValue: z.string().trim().min(8).max(2000),
  useCases: z.string().trim().min(8).max(2000),
  risks: z.string().trim().min(8).max(2000),
  backerPerks: optionalText(3000),
});

export const ProjectTeamMemberSchema = z.object({
  id: z.string().max(128).optional(),
  name: z.string().trim().min(2, "Enter a member name.").max(100),
  role: z.string().trim().min(2, "Enter a role.").max(100),
  department: optionalText(120),
  rollNumber: optionalText(80),
  email: z.string().trim().email("Enter a valid email.").or(z.literal("")),
  bio: optionalText(1000),
  idProofFileId: z.string().max(128).optional().or(z.literal("")),
});

export const ProjectTeamSchema = z.object({
  team: z.array(ProjectTeamMemberSchema).min(1, "Add at least one team member.").max(10),
});

export const ProjectFacultySchema = z.object({
  professorName: optionalText(120),
  professorRole: optionalText(120),
  professorOrganisation: optionalText(160),
  professorEmail: z.string().trim().email("Enter a valid faculty email.").or(z.literal("")),
  professorPhone: optionalText(40),
  facultyLetterFileId: z.string().max(128).optional().or(z.literal("")),
});

export const UseOfFundsRowSchema = z.object({
  item: z.string().trim().min(2, "Name this use of funds.").max(120),
  percent: z.coerce.number().int().min(1).max(100),
});

export const ProjectMilestoneDraftSchema = z.object({
  id: z.string().max(128).optional(),
  title: z.string().trim().min(2, "Enter a milestone title.").max(120),
  description: optionalText(1000),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a target date."),
  proofFileId: z.string().max(128).optional().or(z.literal("")),
  proofUrl: optionalUrl.refine((value) => !value || value.startsWith("https://"), "Use an https proof link."),
});

export const ProjectFundingSchema = z.object({
  fundingGoalRupees: z.coerce.number().positive("Enter a positive funding goal.").max(100_000_000),
  proposedUnitValueRupees: z.coerce.number().positive("Enter a proposed unit value.").max(1_000_000),
  totalUnits: z.coerce.number().int().min(1).max(1_000_000),
  minUnitsPerInvestor: z.coerce.number().int().min(1).max(1_000_000),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a funding deadline."),
  useOfFunds: z.array(UseOfFundsRowSchema).min(1).max(12).refine(
    (rows) => rows.reduce((sum, row) => sum + row.percent, 0) === 100,
    "Use-of-funds percentages must total 100%.",
  ),
  milestones: z.array(ProjectMilestoneDraftSchema).min(2, "Add at least 2 milestones.").max(6, "Use no more than 6 milestones."),
  timeCommitmentHours: z.coerce.number().int().min(0).max(10_000).default(0),
  mentorSupportNeeded: optionalText(1000),
}).superRefine((value, context) => {
  if (value.minUnitsPerInvestor > value.totalUnits) {
    context.addIssue({ code: "custom", path: ["minUnitsPerInvestor"], message: "Minimum units cannot exceed total units." });
  }
});

export const ProjectMediaSchema = z.object({
  coverFileId: z.string().max(128).optional().or(z.literal("")),
  galleryFileIds: z.array(z.string().max(128)).max(8),
  projectVideoFileId: z.string().max(128).optional().or(z.literal("")),
  reportFileId: z.string().max(128).optional().or(z.literal("")),
  pitchFileId: z.string().max(128).optional().or(z.literal("")),
  githubUrl: optionalUrl,
  demoUrl: optionalUrl,
});

export const ProjectSearchSchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
  stage: z.enum(STAGES).optional(),
  type: z.enum(PROJECT_TYPES).optional(),
});

export const ProjectWizardSchema = ProjectBasicsSchema
  .merge(ProjectStorySchema)
  .merge(ProjectTeamSchema)
  .merge(ProjectFacultySchema)
  .merge(ProjectFundingSchema)
  .safeExtend(ProjectMediaSchema.shape);

const draftString = (max: number) => z.string().max(max).optional();
const draftNumber = z.union([z.number(), z.string().max(32)]).optional();
const draftTeamMemberSchema = z.object({
  id: z.string().max(128).optional(),
  name: draftString(100),
  role: draftString(100),
  department: draftString(120),
  rollNumber: draftString(80),
  email: draftString(320),
  bio: draftString(1000),
  idProofFileId: draftString(128),
});
const draftMilestoneSchema = z.object({
  id: z.string().max(128).optional(),
  title: draftString(120),
  description: draftString(1000),
  targetDate: draftString(32),
  proofFileId: draftString(128),
  proofUrl: draftString(2048),
});

export const ProjectDraftSchema = z.object({
  title: draftString(100),
  tagline: draftString(180),
  category: draftString(80),
  stage: draftString(80),
  projectType: draftString(40),
  investmentMode: draftString(40),
  problem: draftString(3000),
  solution: draftString(3000),
  targetUsers: draftString(1500),
  description: draftString(6000),
  uniqueValue: draftString(2000),
  useCases: draftString(2000),
  risks: draftString(2000),
  backerPerks: draftString(3000),
  team: z.array(draftTeamMemberSchema).max(10).optional(),
  professorName: draftString(120),
  professorRole: draftString(120),
  professorOrganisation: draftString(160),
  professorEmail: draftString(320),
  professorPhone: draftString(40),
  facultyLetterFileId: draftString(128),
  fundingGoalRupees: draftNumber,
  proposedUnitValueRupees: draftNumber,
  totalUnits: draftNumber,
  minUnitsPerInvestor: draftNumber,
  deadline: draftString(32),
  useOfFunds: z.array(z.object({ item: draftString(120), percent: draftNumber })).max(12).optional(),
  milestones: z.array(draftMilestoneSchema).max(6).optional(),
  timeCommitmentHours: draftNumber,
  mentorSupportNeeded: draftString(1000),
  coverFileId: draftString(128),
  galleryFileIds: z.array(z.string().max(128)).max(8).optional(),
  projectVideoFileId: draftString(128),
  reportFileId: draftString(128),
  pitchFileId: draftString(128),
  githubUrl: draftString(2048),
  demoUrl: draftString(2048),
});

export const ProjectWizardSteps = [
  "Basics",
  "Story",
  "Team",
  "Faculty guide",
  "Funding",
  "Media and links",
  "Review and submit",
] as const;

export type ProjectWizardData = z.infer<typeof ProjectWizardSchema>;
export type ProjectDraftData = z.infer<typeof ProjectDraftSchema>;