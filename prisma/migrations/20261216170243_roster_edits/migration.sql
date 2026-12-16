-- CreateTable
CREATE TABLE "RosterEdit" (
    "id" TEXT NOT NULL,
    "rosterId" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "fromStatus" "EntryStatus" NOT NULL,
    "fromIsManual" BOOLEAN NOT NULL,
    "toStatus" "EntryStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RosterEdit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RosterEdit_rosterId_createdAt_idx" ON "RosterEdit"("rosterId", "createdAt");

-- CreateIndex
CREATE INDEX "RosterEdit_entryId_createdAt_idx" ON "RosterEdit"("entryId", "createdAt");

-- AddForeignKey
ALTER TABLE "RosterEdit" ADD CONSTRAINT "RosterEdit_rosterId_fkey" FOREIGN KEY ("rosterId") REFERENCES "Roster"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RosterEdit" ADD CONSTRAINT "RosterEdit_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "RosterEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
