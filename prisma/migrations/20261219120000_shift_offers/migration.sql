ALTER TABLE "AgencyResponse" ADD COLUMN "acceptedAt" TIMESTAMP(3), ADD COLUMN "declinedAt" TIMESTAMP(3);
CREATE TABLE "ShiftNotice" (
  "id" TEXT PRIMARY KEY,
  "requestId" TEXT NOT NULL,
  "workerId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
  "sentAt" TIMESTAMP(3),
  FOREIGN KEY ("requestId","workerId") REFERENCES "AgencyResponse"("requestId","workerId") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ShiftNotice_requestId_workerId_kind_key" ON "ShiftNotice"("requestId","workerId","kind");
CREATE INDEX "ShiftNotice_nextAttemptAt_idx" ON "ShiftNotice"("nextAttemptAt");
