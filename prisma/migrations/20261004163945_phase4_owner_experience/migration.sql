-- AlterTable
ALTER TABLE "Project" ADD COLUMN "reviewerNote" TEXT;

-- AlterTable
ALTER TABLE "TimeOffer" ADD COLUMN "respondedAt" DATETIME;
ALTER TABLE "TimeOffer" ADD COLUMN "responseMessage" TEXT;

-- CreateTable
CREATE TABLE "ProjectView" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "viewedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProjectView_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "ProjectView_projectId_viewedAt_idx" ON "ProjectView"("projectId", "viewedAt");
