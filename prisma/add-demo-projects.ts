import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

const prisma = new PrismaClient();

const demoProjects = [
  {
    slug: "solarpulse-monitor",
    title: "SolarPulse Monitor",
    ownerName: "Demo Founder Asha",
    ownerEmail: "demo.asha@example.test",
    category: "Sustainability",
    stage: "Prototype",
    projectType: "MVP",
    investmentMode: "BOTH",
    problem: "Small campuses often cannot see where their solar power is produced, stored, or wasted, making it difficult to improve energy use.",
    solution: "SolarPulse combines low-cost sensor readings with a simple dashboard that shows generation, battery levels, and building demand.",
    targetUsers: "School and university facilities teams, student energy clubs, and community buildings with small solar installations.",
    description: "SolarPulse Monitor is a student-built concept for understanding small solar installations. The prototype brings inverter and battery readings together, highlights unusual drops in generation, and turns energy data into practical weekly summaries. All funding and unit values on StakeVault are simulated.",
    uniqueValue: "A low-cost, easy-to-understand energy dashboard designed for campuses without a dedicated energy analytics team.",
    useCases: "Monitor campus solar output, compare building consumption, identify maintenance issues, and run student energy-efficiency projects.",
    risks: "Sensor readings and inverter integrations vary between installations. The team must validate measurement accuracy, protect connected devices, and test the dashboard against real operating conditions before any deployment.",
    imageUrl: "/project-images/solarpulse-monitor.svg",
    imageGradient: "linear-gradient(135deg,#10264A,#F59E0B)",
    accent: "#F59E0B",
    fundingGoalPaise: 5_000_000,
    unitValuePaise: 10_000,
    totalUnits: 500,
    score: 78,
    deadlineDays: 90,
    teamRole: "Energy systems and hardware lead",
    department: "Electrical Engineering",
    teamBio: "Fictional student founder profile created for StakeVault's local demo data.",
    milestones: [
      { title: "Validate sensor readings", description: "Compare prototype readings with reference measurements across a range of sunlight conditions." },
      { title: "Build the campus dashboard", description: "Create a usable dashboard for generation, storage, and building demand." },
      { title: "Run an energy pilot", description: "Test a supervised pilot and document reliability, usability, and maintenance findings." },
    ],
  },
  {
    slug: "carelink-campus",
    title: "CareLink Campus",
    ownerName: "Demo Founder Imran",
    ownerEmail: "demo.imran@example.test",
    category: "Healthcare",
    stage: "MVP",
    projectType: "STARTUP",
    investmentMode: "TIME",
    problem: "Students can struggle to find the right campus wellbeing service, understand what support is available, or know how to reach it.",
    solution: "CareLink provides a privacy-conscious directory of verified campus support options with clear service hours, accessibility details, and referral guidance.",
    targetUsers: "University students, campus wellbeing teams, accessibility offices, and student support organizations.",
    description: "CareLink Campus is a student-built directory concept that helps people navigate campus wellbeing services. It focuses on clear service information, accessibility, and safe signposting rather than diagnosis or emergency care. The demo uses fictional content and simulated values only.",
    uniqueValue: "A campus-first service guide that makes support options easier to discover without collecting sensitive health histories.",
    useCases: "Find counselling and wellbeing resources, check accessibility and opening hours, and help student-support teams keep service information current.",
    risks: "Information must be reviewed by qualified campus staff and kept up to date. The product must not provide medical advice, imply emergency response, or collect sensitive personal health information.",
    imageUrl: "/project-images/carelink-campus.svg",
    imageGradient: "linear-gradient(135deg,#153252,#16A6A1)",
    accent: "#16A6A1",
    fundingGoalPaise: 4_500_000,
    unitValuePaise: 9_000,
    totalUnits: 500,
    score: 81,
    deadlineDays: 105,
    teamRole: "Service design and accessibility lead",
    department: "Health Sciences",
    teamBio: "Fictional student founder profile created for StakeVault's local demo data.",
    milestones: [
      { title: "Map campus support services", description: "Work with campus stakeholders to document approved services and referral boundaries." },
      { title: "Test accessible service directory", description: "Review navigation and content with representative student testers." },
      { title: "Complete a supervised campus pilot", description: "Run a limited pilot with service owners and a documented update process." },
    ],
  },
  {
    slug: "skillspring-labs",
    title: "SkillSpring Labs",
    ownerName: "Demo Founder Nila",
    ownerEmail: "demo.nila@example.test",
    category: "Education",
    stage: "Prototype",
    projectType: "COMMUNITY",
    investmentMode: "MONEY",
    problem: "Students often need short, practical help with unfamiliar tools but cannot easily find a peer who has time to explain a specific task.",
    solution: "SkillSpring matches short student-led learning sessions with small, structured practice activities and clear learning goals.",
    targetUsers: "University students, student clubs, peer tutors, and campus learning-support teams.",
    description: "SkillSpring Labs is a peer-learning project for short, practical sessions such as spreadsheet basics, prototyping, and introductory coding. Learners can find a session, practise a focused task, and share feedback. This fictional demo does not promise academic outcomes and all backing values are simulated.",
    uniqueValue: "Bite-sized, peer-led learning focused on one practical skill at a time, with reusable activities for student communities.",
    useCases: "Run club workshops, host beginner-friendly tool sessions, and help peer tutors share short guided exercises.",
    risks: "Session quality and tutor availability may vary. Learning materials need review, and the platform must protect student contact information and provide clear moderation for community sessions.",
    imageUrl: "/project-images/skillspring-labs.svg",
    imageGradient: "linear-gradient(135deg,#25316B,#9A61E8)",
    accent: "#9A61E8",
    fundingGoalPaise: 3_600_000,
    unitValuePaise: 7_200,
    totalUnits: 500,
    score: 76,
    deadlineDays: 120,
    teamRole: "Learning experience and community lead",
    department: "Education Technology",
    teamBio: "Fictional student founder profile created for StakeVault's local demo data.",
    milestones: [
      { title: "Select pilot learning topics", description: "Choose practical topics and define a clear outcome for each short session." },
      { title: "Create and review practice activities", description: "Prepare beginner-friendly exercises and review them with peer tutors." },
      { title: "Host the first student workshops", description: "Run pilot sessions, gather learner feedback, and improve the activity format." },
    ],
  },
] as const;

async function main() {
  const ownerPasswordHash = await bcrypt.hash(randomBytes(32).toString("base64url"), 12);

  for (const seed of demoProjects) {
    const owner = await prisma.user.upsert({
      where: { email: seed.ownerEmail },
      create: {
        name: seed.ownerName,
        email: seed.ownerEmail,
        passwordHash: ownerPasswordHash,
        role: "MEMBER",
        expertStatus: "NONE",
        userType: "STUDENT",
        institution: "StakeVault Demo Campus",
        emailVerifiedAt: new Date(),
        wallet: { create: { balancePaise: 0, initialBalancePaise: 0 } },
      },
      update: {
        name: seed.ownerName,
        role: "MEMBER",
        userType: "STUDENT",
        institution: "StakeVault Demo Campus",
      },
      select: { id: true, name: true, institution: true },
    });

    const project = await prisma.project.upsert({
      where: { slug: seed.slug },
      create: {
        slug: seed.slug,
        ownerId: owner.id,
        title: seed.title,
        category: seed.category,
        stage: seed.stage,
        status: "APPROVED",
        problem: seed.problem,
        solution: seed.solution,
        targetUsers: seed.targetUsers,
        description: seed.description,
        uniqueValue: seed.uniqueValue,
        useCases: seed.useCases,
        risks: seed.risks,
        imageGradient: seed.imageGradient,
        imageUrl: seed.imageUrl,
        accent: seed.accent,
        unitValuePaise: seed.unitValuePaise,
        totalUnits: seed.totalUnits,
        soldUnits: 0,
        score: seed.score,
        fundingGoalPaise: seed.fundingGoalPaise,
        proposedUnitValuePaise: seed.unitValuePaise,
        minUnitsPerInvestor: 1,
        deadline: new Date(Date.now() + seed.deadlineDays * 86_400_000),
        useOfFunds: JSON.stringify([
          { item: "Prototype development", percent: 45 },
          { item: "Testing and pilot", percent: 35 },
          { item: "Accessible documentation", percent: 20 },
        ]),
        backerPerks: "Fictional demo project. Simulated values only.",
        tagline: `${seed.category} ideas built by students, tested with care.`,
        projectType: seed.projectType,
        facultyVerified: false,
        investmentMode: seed.investmentMode,
        timeCommitmentHours: seed.investmentMode === "TIME" || seed.investmentMode === "BOTH" ? 12 : 0,
        mentorSupportNeeded: seed.investmentMode === "TIME" || seed.investmentMode === "BOTH"
          ? "Feedback on the prototype and supervised pilot planning."
          : null,
        members: {
          create: {
            name: owner.name,
            role: seed.teamRole,
            occupation: "Student",
            highestEducation: "Undergraduate",
            organisation: owner.institution,
            department: seed.department,
            email: seed.ownerEmail,
            bio: seed.teamBio,
          },
        },
      },
      update: {
        ownerId: owner.id,
        title: seed.title,
        category: seed.category,
        stage: seed.stage,
        status: "APPROVED",
        problem: seed.problem,
        solution: seed.solution,
        targetUsers: seed.targetUsers,
        description: seed.description,
        uniqueValue: seed.uniqueValue,
        useCases: seed.useCases,
        risks: seed.risks,
        imageGradient: seed.imageGradient,
        imageUrl: seed.imageUrl,
        accent: seed.accent,
        unitValuePaise: seed.unitValuePaise,
        totalUnits: seed.totalUnits,
        fundingGoalPaise: seed.fundingGoalPaise,
        proposedUnitValuePaise: seed.unitValuePaise,
        score: seed.score,
        projectType: seed.projectType,
        investmentMode: seed.investmentMode,
        mentorSupportNeeded: seed.investmentMode === "TIME" || seed.investmentMode === "BOTH"
          ? "Feedback on the prototype and supervised pilot planning."
          : null,
      },
      select: { id: true, title: true },
    });

    for (const [milestoneIndex, milestone] of seed.milestones.entries()) {
      await prisma.milestone.upsert({
        where: { id: `demo-milestone-${seed.slug}-${milestoneIndex + 1}` },
        create: {
          id: `demo-milestone-${seed.slug}-${milestoneIndex + 1}`,
          projectId: project.id,
          title: milestone.title,
          description: milestone.description,
          sortOrder: milestoneIndex,
          targetDate: new Date(Date.now() + (milestoneIndex + 1) * 30 * 86_400_000),
        },
        update: {
          title: milestone.title,
          description: milestone.description,
          sortOrder: milestoneIndex,
        },
      });
    }

    console.info(`Added or updated ${project.title} (${seed.category}).`);
  }
}

main()
  .catch((error: unknown) => {
    console.error("Could not add demo projects:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
