-- CreateTable
CREATE TABLE "TemporaryCover" (
    "id" TEXT NOT NULL,
    "rosterId" TEXT NOT NULL,
    "editId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "processId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TemporaryCover_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TemporaryCover_editId_key" ON "TemporaryCover"("editId");

-- CreateIndex
CREATE INDEX "TemporaryCover_rosterId_date_idx" ON "TemporaryCover"("rosterId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "TemporaryCover_rosterId_employeeId_processId_date_key" ON "TemporaryCover"("rosterId", "employeeId", "processId", "date");

-- AddForeignKey
ALTER TABLE "TemporaryCover" ADD CONSTRAINT "TemporaryCover_rosterId_fkey" FOREIGN KEY ("rosterId") REFERENCES "Roster"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemporaryCover" ADD CONSTRAINT "TemporaryCover_editId_fkey" FOREIGN KEY ("editId") REFERENCES "RosterEdit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemporaryCover" ADD CONSTRAINT "TemporaryCover_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemporaryCover" ADD CONSTRAINT "TemporaryCover_processId_fkey" FOREIGN KEY ("processId") REFERENCES "Process"("id") ON DELETE CASCADE ON UPDATE CASCADE;
