CREATE TABLE "WorkflowMail" (
  "id" TEXT PRIMARY KEY,
  "recipient" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "WorkflowMail_nextAttemptAt_idx" ON "WorkflowMail"("nextAttemptAt");
ALTER TABLE "AgencyRequest" ADD COLUMN "contractId" TEXT;
CREATE INDEX "AgencyRequest_contractId_idx" ON "AgencyRequest"("contractId");
