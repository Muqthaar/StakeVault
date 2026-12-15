-- CreateTable
CREATE TABLE "VerificationToken" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VerificationToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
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
    "coverImageUrl" TEXT,
    "galleryMediaUrls" TEXT,
    "projectVideoUrl" TEXT,
    "accent" TEXT NOT NULL,
    "unitValuePaise" INTEGER NOT NULL,
    "totalUnits" INTEGER NOT NULL DEFAULT 1000,
    "soldUnits" INTEGER NOT NULL DEFAULT 0,
    "score" INTEGER NOT NULL DEFAULT 0,
    "projectType" TEXT NOT NULL DEFAULT 'IDEA',
    "facultyVerified" BOOLEAN NOT NULL DEFAULT false,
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
    CONSTRAINT "Project_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Project" ("accent", "category", "coverImageUrl", "createdAt", "demoUrl", "description", "galleryMediaUrls", "githubUrl", "id", "idProofUrl", "imageGradient", "imageUrl", "investmentMode", "mentorSupportNeeded", "ownerId", "pitchUrl", "problem", "professorEmail", "professorName", "professorOrganisation", "professorPhone", "professorRole", "projectType", "projectVideoUrl", "reportUrl", "risks", "score", "slug", "soldUnits", "solution", "stage", "status", "targetUsers", "timeCommitmentHours", "title", "totalUnits", "uniqueValue", "unitValuePaise", "updatedAt", "useCases") SELECT "accent", "category", "coverImageUrl", "createdAt", "demoUrl", "description", "galleryMediaUrls", "githubUrl", "id", "idProofUrl", "imageGradient", "imageUrl", "investmentMode", "mentorSupportNeeded", "ownerId", "pitchUrl", "problem", "professorEmail", "professorName", "professorOrganisation", "professorPhone", "professorRole", "projectType", "projectVideoUrl", "reportUrl", "risks", "score", "slug", "soldUnits", "solution", "stage", "status", "targetUsers", "timeCommitmentHours", "title", "totalUnits", "uniqueValue", "unitValuePaise", "updatedAt", "useCases" FROM "Project";
DROP TABLE "Project";
ALTER TABLE "new_Project" RENAME TO "Project";
CREATE UNIQUE INDEX "Project_slug_key" ON "Project"("slug");
CREATE TABLE "new_ProjectMember" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "age" INTEGER,
    "idVerified" BOOLEAN NOT NULL DEFAULT false,
    "occupation" TEXT,
    "highestEducation" TEXT,
    "organisation" TEXT,
    "idProofUrl" TEXT,
    "bio" TEXT NOT NULL,
    CONSTRAINT "ProjectMember_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_ProjectMember" ("age", "bio", "highestEducation", "id", "idProofUrl", "name", "occupation", "organisation", "projectId", "role") SELECT "age", "bio", "highestEducation", "id", "idProofUrl", "name", "occupation", "organisation", "projectId", "role" FROM "ProjectMember";
DROP TABLE "ProjectMember";
ALTER TABLE "new_ProjectMember" RENAME TO "ProjectMember";
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'MEMBER',
    "expertStatus" TEXT NOT NULL DEFAULT 'NONE',
    "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    "emailVerifiedAt" DATETIME,
    "domain" TEXT,
    "expertise" TEXT,
    "bio" TEXT,
    "workshopRatePaise" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_User" ("bio", "createdAt", "domain", "email", "expertise", "id", "isActive", "name", "passwordHash", "role", "updatedAt", "workshopRatePaise") SELECT "bio", "createdAt", "domain", "email", "expertise", "id", "isActive", "name", "passwordHash", "role", "updatedAt", "workshopRatePaise" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_tokenHash_key" ON "VerificationToken"("tokenHash");
