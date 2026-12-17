-- AlterTable
ALTER TABLE "Roster" ADD COLUMN     "publishNote" TEXT,
ADD COLUMN     "publishedAt" TIMESTAMP(3),
ADD COLUMN     "publishedHardIssues" INTEGER;
