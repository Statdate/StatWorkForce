CREATE TABLE "LatePunch" (
 "id" TEXT PRIMARY KEY, "workerId" TEXT NOT NULL, "requestId" TEXT NOT NULL,
 "reason" TEXT NOT NULL CHECK (length(trim("reason")) BETWEEN 1 AND 600),
 "clockIn" TIMESTAMPTZ(3), "mealStart" TIMESTAMPTZ(3), "mealEnd" TIMESTAMPTZ(3), "clockOut" TIMESTAMPTZ(3),
 "submittedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "approved" BOOLEAN, "reviewedAt" TIMESTAMPTZ(3), "reviewedBy" TEXT,
 CHECK (num_nonnulls("clockIn","mealStart","mealEnd","clockOut")>0),
 CHECK (num_nonnulls("approved","reviewedAt","reviewedBy") IN (0,3)),
 FOREIGN KEY ("requestId","workerId") REFERENCES "AgencyResponse"("requestId","workerId") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX "LatePunch_requestId_workerId_idx" ON "LatePunch"("requestId","workerId");
CREATE UNIQUE INDEX "LatePunch_one_pending" ON "LatePunch"("requestId","workerId") WHERE "approved" IS NULL;
