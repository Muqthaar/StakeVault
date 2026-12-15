import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const projectImages = {
  smartroute: "/project-images/smartroute.svg",
  farmsense: "/project-images/farmsense.svg",
};

async function updateProjectImages() {
  console.log("Adding local project cover images...\n");
  for (const [slug, imageUrl] of Object.entries(projectImages)) {
    const result = await prisma.project.updateMany({
      where: { slug },
      data: { imageUrl },
    });
    if (result.count !== 1) {
      throw new Error(`Expected one project with slug "${slug}", found ${result.count}.`);
    }
    console.log(`${slug}: local image assigned`);
  }
}

updateProjectImages()
  .catch((error: unknown) => {
    console.error("Could not update project images:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
