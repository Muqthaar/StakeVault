import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { applyWalletChange } from "../src/lib/ledger";
import { SIGNUP_BONUS_PAISE } from "../src/lib/constants";

const prisma = new PrismaClient();
const isDevelopment = process.env.NODE_ENV === "development";

function requiredAdminPassword() {
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password || password.length < 12) {
    throw new Error("Set SEED_ADMIN_PASSWORD to a unique password of at least 12 characters before seeding.");
  }
  return password;
}

const adminPassword = requiredAdminPassword();
const demoPassword = isDevelopment
  ? process.env.SEED_DEMO_PASSWORD ?? "DemoMember123!"
  : randomBytes(32).toString("base64url");
const useOfFundsSchema = z.array(z.object({
  item: z.string().min(1).max(120),
  percent: z.number().int().min(1).max(100),
})).min(1).refine((items) => items.reduce((sum, item) => sum + item.percent, 0) === 100);

type SeedUserInput = {
  name: string;
  email: string;
  role: "ADMIN" | "FACULTY" | "EXPERT" | "MEMBER";
  userType: "STUDENT" | "TEACHER" | "PUBLIC";
  institution?: string;
  expertStatus?: "NONE" | "APPROVED";
};

async function upsertUser(input: SeedUserInput, passwordHash: string) {
  const user = await prisma.user.upsert({
    where: { email: input.email },
    create: {
      ...input,
      passwordHash,
      emailVerifiedAt: new Date(),
      wallet: { create: { balancePaise: 0, initialBalancePaise: 0 } },
    },
    update: {
      name: input.name,
      role: input.role,
      userType: input.userType,
      institution: input.institution,
      expertStatus: input.expertStatus ?? "NONE",
      emailVerifiedAt: new Date(),
      passwordHash,
    },
  });
  const wallet = await prisma.wallet.upsert({
    where: { userId: user.id },
    create: { userId: user.id, balancePaise: 0, initialBalancePaise: 0 },
    update: {},
  });
  const entryCount = await prisma.ledgerEntry.count({ where: { userId: user.id } });
  if (wallet.initialBalancePaise === 0 && entryCount === 0 && wallet.balancePaise > 0) {
    await prisma.wallet.update({
      where: { userId: user.id },
      data: { initialBalancePaise: wallet.balancePaise },
    });
  }
  const signupBonus = await prisma.ledgerEntry.findFirst({
    where: { userId: user.id, type: "SIGNUP_BONUS", refType: "USER_SIGNUP", refId: user.id },
  });
  if (!signupBonus) {
    await prisma.$transaction((tx) => applyWalletChange(tx, {
      userId: user.id,
      type: "SIGNUP_BONUS",
      amountPaise: SIGNUP_BONUS_PAISE,
      refType: "USER_SIGNUP",
      refId: user.id,
    }));
  }
  return user;
}

const projectSeeds = [
  { slug: "draft-campus-pantry", title: "Campus Pantry Map", status: "DRAFT", ownerIndex: 0, category: "Social Impact", stage: "Idea", goal: 1_500_000, proposal: 5_000, units: 300, sold: 0, deadlineDays: 90 },
  { slug: "pending-lablink", title: "LabLink Exchange", status: "PENDING", ownerIndex: 1, category: "Technology", stage: "Prototype", goal: 2_400_000, proposal: 8_000, units: 300, sold: 0, deadlineDays: 75 },
  { slug: "changes-repair-cafe", title: "Repair Cafe Network", status: "CHANGES_REQUESTED", ownerIndex: 2, category: "Sustainability", stage: "MVP", goal: 1_800_000, proposal: 6_000, units: 300, sold: 0, deadlineDays: 60 },
  { slug: "approved-ecoloop", title: "EcoLoop Sorter", status: "APPROVED", ownerIndex: 3, category: "Sustainability", stage: "Prototype", goal: 3_000_000, proposal: 10_000, units: 300, sold: 0, deadlineDays: 45 },
  { slug: "closed-studybuddy", title: "StudyBuddy Pods", status: "FUNDING_CLOSED", ownerIndex: 4, category: "Education", stage: "Beta", goal: 2_000_000, proposal: 5_000, units: 400, sold: 400, deadlineDays: -4 },
  { slug: "completed-plantcare", title: "PlantCare Sensor", status: "COMPLETED", ownerIndex: 5, category: "Healthcare", stage: "MVP", goal: 2_500_000, proposal: 10_000, units: 250, sold: 250, deadlineDays: -25 },
  { slug: "rejected-quietspace", title: "QuietSpace Finder", status: "REJECTED", ownerIndex: 6, category: "Education", stage: "Idea", goal: 1_000_000, proposal: 4_000, units: 250, sold: 0, deadlineDays: 30 },
  { slug: "suspended-waterwise", title: "WaterWise Campus", status: "SUSPENDED", ownerIndex: 7, category: "Sustainability", stage: "Prototype", goal: 2_200_000, proposal: 8_000, units: 275, sold: 0, deadlineDays: 35 },
] as const;

async function main() {
  const [adminPasswordHash, demoPasswordHash] = await Promise.all([
    bcrypt.hash(adminPassword, 12),
    bcrypt.hash(demoPassword, 12),
  ]);
  const admin = await upsertUser({
    name: "StakeVault Admin",
    email: "admin@example.test",
    role: "ADMIN",
    userType: "PUBLIC",
    institution: "StakeVault Demo",
  }, adminPasswordHash);
  const faculty = await upsertUser({
    name: "Dr. Anika Sen",
    email: "faculty@example.test",
    role: "FACULTY",
    userType: "TEACHER",
    institution: "Northbridge Institute",
  }, demoPasswordHash);
  const experts = await Promise.all([
    upsertUser({ name: "Rohan Das", email: "rohan.expert@example.test", role: "EXPERT", userType: "PUBLIC", expertStatus: "APPROVED", institution: "Northbridge Institute" }, demoPasswordHash),
    upsertUser({ name: "Leena Rao", email: "leena.expert@example.test", role: "EXPERT", userType: "TEACHER", expertStatus: "APPROVED", institution: "Westfield College" }, demoPasswordHash),
  ]);
  for (const [index, expert] of experts.entries()) {
    await prisma.expertProfile.upsert({
      where: { userId: expert.id },
      create: {
        userId: expert.id,
        domain: index === 0 ? "Product design" : "Sustainable systems",
        expertise: index === 0 ? "Prototyping and user research" : "Circular economy and materials",
        bio: "Fictional demo mentor profile.",
        yearsExperience: 5 + index,
        workshopRatePaise: 0,
      },
      update: {},
    });
  }

  const memberNames = [
    "Maya Kapoor", "Ishaan Mehta", "Nisha Iyer", "Kabir Shah", "Tara Nair",
    "Aarav Menon", "Sara Ali", "Vihaan Bose", "Riya Khanna", "Dev Malhotra",
  ];
  const members = await Promise.all(memberNames.map((name, index) => upsertUser({
    name,
    email: `member${String(index + 1).padStart(2, "0")}@example.test`,
    role: "MEMBER",
    userType: index % 4 === 0 ? "PUBLIC" : "STUDENT",
    institution: index % 4 === 0 ? undefined : "Northbridge Institute",
  }, demoPasswordHash)));

  const projects = new Map<string, { id: string; ownerId: string; title: string; status: string; totalUnits: number; unitValuePaise: number }>();
  for (const [projectIndex, seed] of projectSeeds.entries()) {
    const owner = members[seed.ownerIndex];
    const isApproved = ["APPROVED", "FUNDING_CLOSED", "COMPLETED"].includes(seed.status);
    const allocation = useOfFundsSchema.parse([
      { item: "Prototype and materials", percent: 55 },
      { item: "Testing and access", percent: 30 },
      { item: "Documentation", percent: 15 },
    ]);
    const project = await prisma.project.upsert({
      where: { slug: seed.slug },
      create: {
        slug: seed.slug,
        ownerId: owner.id,
        title: seed.title,
        category: seed.category,
        stage: seed.stage,
        status: seed.status,
        problem: `${seed.title} addresses a fictional campus challenge with a practical, student-led approach.`,
        solution: `A tested demo concept for ${seed.title.toLowerCase()} that can grow through student feedback.`,
        targetUsers: "Students, faculty, and campus teams in a fictional academic community.",
        description: `${seed.title} is fictional seed data for StakeVault. Simulated values only; not a real investment.`,
        uniqueValue: "A focused campus-first approach with measurable milestones.",
        useCases: "Campus pilots, student clubs, and academic demonstrations.",
        risks: "All values and organizations in this seeded record are fictional.",
        imageGradient: "linear-gradient(135deg,#6366F1,#14B8A6)",
        accent: "#6366F1",
        unitValuePaise: isApproved ? seed.proposal : 0,
        proposedUnitValuePaise: seed.proposal,
        fundingGoalPaise: seed.goal,
        totalUnits: seed.units,
        soldUnits: seed.sold,
        minUnitsPerInvestor: 1,
        deadline: new Date(Date.now() + seed.deadlineDays * 86_400_000),
        useOfFunds: JSON.stringify(allocation),
        backerPerks: "Progress notes and invitations to fictional demo sessions.",
        tagline: `A better campus, one practical idea at a time: ${seed.title}.`,
        facultyVerified: isApproved,
        facultyVerifiedById: isApproved ? faculty.id : null,
        facultyAssigneeId: faculty.id,
        score: 65 + (projectIndex * 4) % 30,
        projectType: projectIndex % 2 === 0 ? "MVP" : "RESEARCH",
        investmentMode: "MONEY",
        members: { create: [{
          name: owner.name,
          role: projectIndex === 0 ? "Project lead" : "Project builder",
          age: 19 + (projectIndex % 5),
          idVerified: isApproved,
          occupation: "Student",
          highestEducation: "Undergraduate",
          organisation: owner.institution,
          department: ["Design", "Computing", "Science", "Business"][projectIndex % 4],
          rollNumber: `DEMO-${String(projectIndex + 1).padStart(3, "0")}`,
          email: `member${String(seed.ownerIndex + 1).padStart(2, "0")}@example.test`,
          bio: "Fictional student contributor for local seed data.",
        }] },
      },
      update: {
        ownerId: owner.id,
        title: seed.title,
        category: seed.category,
        stage: seed.stage,
        status: seed.status,
        proposedUnitValuePaise: seed.proposal,
        fundingGoalPaise: seed.goal,
        facultyAssigneeId: faculty.id,
        facultyVerified: isApproved,
        facultyVerifiedById: isApproved ? faculty.id : null,
      },
      select: { id: true, ownerId: true, title: true, status: true, totalUnits: true, unitValuePaise: true },
    });
    projects.set(seed.slug, project);

    const milestoneSeeds = [
      { title: "Problem validation", done: true },
      { title: "Working prototype", done: projectIndex % 2 === 0 },
      { title: "Campus pilot", done: seed.status === "COMPLETED" },
    ];
    for (const [index, milestone] of milestoneSeeds.entries()) {
      const id = `seed-milestone-${seed.slug}-${index + 1}`;
      const completedAt = milestone.done ? new Date(Date.now() - 3 * 86_400_000) : null;
      await prisma.milestone.upsert({
        where: { id },
        create: {
          id,
          projectId: project.id,
          title: milestone.title,
          description: `${milestone.title} milestone for fictional demo data.`,
          done: milestone.done,
          sortOrder: index,
          targetDate: new Date(Date.now() + (index + 1) * 14 * 86_400_000),
          completedAt,
          verifiedByAdmin: milestone.done && isApproved,
        },
        update: { done: milestone.done, completedAt, verifiedByAdmin: milestone.done && isApproved },
      });
    }

    const updateId = `seed-update-${seed.slug}`;
    await prisma.projectUpdate.upsert({
      where: { id: updateId },
      create: { id: updateId, projectId: project.id, title: "Demo checkpoint", body: `${seed.title} posted a fictional project progress update.` },
      update: {},
    });
    const pointId = `seed-value-${seed.slug}`;
    await prisma.performancePoint.upsert({
      where: { id: pointId },
      create: { id: pointId, projectId: project.id, label: "Seed valuation", value: seed.proposal, reason: "SEED_DATA" },
      update: { value: seed.proposal },
    });
    if (isApproved) {
      const evaluationId = `seed-evaluation-${seed.slug}`;
      await prisma.evaluation.upsert({
        where: { id: evaluationId },
        create: { id: evaluationId, projectId: project.id, adminId: admin.id, score: 72 + projectIndex, feedback: "Fictional seeded review.", unitValuePaise: seed.proposal },
        update: { score: 72 + projectIndex, unitValuePaise: seed.proposal },
      });
    }
  }

  const approvedProject = projects.get("approved-ecoloop");
  if (!approvedProject) throw new Error("Seed approved project is missing.");
  const investments = [
    { user: members[8], units: 8, id: "seed-invest-01" },
    { user: members[9], units: 10, id: "seed-invest-02" },
    { user: members[1], units: 6, id: "seed-invest-03" },
  ];
  for (const investment of investments) {
    if (await prisma.ledgerEntry.findFirst({
      where: { userId: investment.user.id, type: "INVEST", refType: "SEED_INVESTMENT", refId: investment.id },
    })) continue;
    const amountPaise = investment.units * approvedProject.unitValuePaise;
    await prisma.$transaction(async (tx) => {
      await applyWalletChange(tx, { userId: investment.user.id, type: "INVEST", amountPaise: -amountPaise, refType: "SEED_INVESTMENT", refId: investment.id });
      await tx.project.update({ where: { id: approvedProject.id }, data: { soldUnits: { increment: investment.units } } });
      await tx.transaction.create({
        data: { id: investment.id, userId: investment.user.id, projectId: approvedProject.id, units: investment.units, unitPricePaise: approvedProject.unitValuePaise, totalPaise: amountPaise },
      });
      await tx.holding.upsert({
        where: { userId_projectId: { userId: investment.user.id, projectId: approvedProject.id } },
        create: { userId: investment.user.id, projectId: approvedProject.id, units: investment.units, avgPricePaise: approvedProject.unitValuePaise, investedPaise: amountPaise },
        update: { units: { increment: investment.units }, investedPaise: { increment: amountPaise } },
      });
    });
  }

  const discussion = [
    { id: "seed-comment-ecoloop-1", userId: members[4].id, parentId: null, body: "Which campus waste streams does the first pilot cover?", isQuestion: true },
    { id: "seed-comment-ecoloop-2", userId: members[3].id, parentId: "seed-comment-ecoloop-1", body: "The demo is focused on mixed recycling from the student commons.", isQuestion: false },
    { id: "seed-comment-ecoloop-3", userId: experts[0].id, parentId: null, body: "A clear baseline will make the pilot results easier to compare.", isQuestion: false },
  ];
  for (const comment of discussion) {
    await prisma.comment.upsert({
      where: { id: comment.id },
      create: { ...comment, projectId: approvedProject.id, status: "VISIBLE" },
      update: { body: comment.body, status: "VISIBLE" },
    });
  }

  await prisma.watchlist.upsert({
    where: { userId_projectId: { userId: members[0].id, projectId: approvedProject.id } },
    create: { userId: members[0].id, projectId: approvedProject.id },
    update: {},
  });
  await prisma.timeOffer.upsert({
    where: { id: "seed-time-offer-01" },
    create: { id: "seed-time-offer-01", userId: experts[1].id, projectId: approvedProject.id, hours: 2, message: "Fictional offer to review the pilot plan.", status: "PENDING" },
    update: {},
  });
  await prisma.recurringPledge.upsert({
    where: { id: "seed-pledge-01" },
    create: { id: "seed-pledge-01", userId: members[5].id, projectId: approvedProject.id, unitsPerRun: 1, intervalDays: 30, nextRunAt: new Date(Date.now() + 30 * 86_400_000), active: true },
    update: {},
  });
  await prisma.portfolioSnapshot.upsert({
    where: { id: "seed-snapshot-01" },
    create: { id: "seed-snapshot-01", userId: members[8].id, projectId: approvedProject.id, valuePaise: 8 * approvedProject.unitValuePaise, investedPaise: 8 * approvedProject.unitValuePaise },
    update: {},
  });

  if (isDevelopment) {
    console.info("StakeVault fictional seed credentials:");
    console.info(`Admin: admin@example.test / ${adminPassword}`);
    console.info(`Other demo users: <role-specific email>@example.test / ${demoPassword}`);
  }
  console.info("Seeded 1 admin, 1 faculty, 2 experts, 10 members, 8 projects and linked demo activity.");
}

main()
  .catch(() => {
    console.error("StakeVault seed failed. Check the migration state and seed environment variables.");
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
