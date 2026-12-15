import { prisma } from "@/lib/prisma";
import { storage } from "@/lib/storage";

async function main() {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const orphanedFiles = await prisma.file.findMany({
    where: {
      createdAt: { lt: cutoff },
      projectAssets: { none: {} },
      memberProofs: { none: {} },
      milestoneProofs: { none: {} },
    },
    select: { id: true, storageKey: true },
  });

  for (const file of orphanedFiles) {
    await storage.delete(file.storageKey);
    await prisma.file.delete({ where: { id: file.id } });
  }
  console.info(`Removed ${orphanedFiles.length} orphaned file(s).`);
}

main()
  .catch(() => {
    console.error("Orphaned file cleanup failed.");
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());