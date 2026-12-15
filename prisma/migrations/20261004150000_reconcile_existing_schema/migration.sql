-- AlterTable
ALTER TABLE "ProjectMember" ADD COLUMN "age" INTEGER;
ALTER TABLE "ProjectMember" ADD COLUMN "highestEducation" TEXT;
ALTER TABLE "ProjectMember" ADD COLUMN "idProofUrl" TEXT;
ALTER TABLE "ProjectMember" ADD COLUMN "occupation" TEXT;
ALTER TABLE "ProjectMember" ADD COLUMN "organisation" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN "bio" TEXT;
ALTER TABLE "User" ADD COLUMN "domain" TEXT;
ALTER TABLE "User" ADD COLUMN "expertise" TEXT;
ALTER TABLE "User" ADD COLUMN "workshopRatePaise" INTEGER;

-- CreateTable
CREATE TABLE "ExpertProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "expertise" TEXT NOT NULL,
    "bio" TEXT NOT NULL,
    "yearsExperience" INTEGER NOT NULL DEFAULT 0,
    "workshopRatePaise" INTEGER NOT NULL DEFAULT 0,
    "availability" TEXT NOT NULL DEFAULT 'Open to mentoring',
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "problem" TEXT NOT NULL,
    "solution" TEXT NOT NULL,
    "targetUsers" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "uniqueValue" TEXT NOT NULL,
    "useCases" TEXT NOT NULL,
    "risks" TEXT NOT NULL,
    "imageGradient" TEXT NOT NULL,
    "imageUrl" TEXT,
    "accent" TEXT NOT NULL,
    "unitValuePaise" INTEGER NOT NULL,
    "totalUnits" INTEGER NOT NULL DEFAULT 1000,
    "soldUnits" INTEGER NOT NULL DEFAULT 0,
    "score" INTEGER NOT NULL DEFAULT 0,
    "projectType" TEXT NOT NULL DEFAULT 'IDEA',
    "investmentMode" TEXT NOT NULL DEFAULT 'MONEY',
    "timeCommitmentHours" INTEGER,
    "mentorSupportNeeded" TEXT,
    "idProofUrl" TEXT,
    "professorName" TEXT,
    "professorRole" TEXT,
    "professorOrganisation" TEXT,
    "professorEmail" TEXT,
    "professorPhone" TEXT,
    "githubUrl" TEXT,
    "demoUrl" TEXT,
    "reportUrl" TEXT,
    "pitchUrl" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "coverImageUrl" TEXT,
    "galleryMediaUrls" TEXT,
    "projectVideoUrl" TEXT,
    FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Project" ("accent", "category", "createdAt", "demoUrl", "description", "githubUrl", "id", "imageGradient", "ownerId", "pitchUrl", "problem", "reportUrl", "risks", "score", "slug", "soldUnits", "solution", "stage", "status", "targetUsers", "title", "totalUnits", "uniqueValue", "unitValuePaise", "updatedAt", "useCases") SELECT "accent", "category", "createdAt", "demoUrl", "description", "githubUrl", "id", "imageGradient", "ownerId", "pitchUrl", "problem", "reportUrl", "risks", "score", "slug", "soldUnits", "solution", "stage", "status", "targetUsers", "title", "totalUnits", "uniqueValue", "unitValuePaise", "updatedAt", "useCases" FROM "Project";
DROP TABLE "Project";
ALTER TABLE "new_Project" RENAME TO "Project";
CREATE UNIQUE INDEX "Project_slug_key" ON "Project"("slug" ASC);
CREATE TABLE "new_Transaction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "units" INTEGER NOT NULL,
    "unitPricePaise" INTEGER NOT NULL,
    "totalPaise" INTEGER NOT NULL,
    "supportType" TEXT NOT NULL DEFAULT 'MONEY',
    "timeHours" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Transaction" ("createdAt", "id", "projectId", "totalPaise", "unitPricePaise", "units", "userId") SELECT "createdAt", "id", "projectId", "totalPaise", "unitPricePaise", "units", "userId" FROM "Transaction";
DROP TABLE "Transaction";
ALTER TABLE "new_Transaction" RENAME TO "Transaction";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "ExpertProfile_userId_key" ON "ExpertProfile"("userId" ASC);
