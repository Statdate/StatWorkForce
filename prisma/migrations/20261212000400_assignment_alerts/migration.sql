ALTER TABLE "StaffEnrollment"
  ADD COLUMN "travelAlerts" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "registryAlerts" BOOLEAN NOT NULL DEFAULT false;

CREATE TYPE "AssignmentKind" AS ENUM ('TRAVEL', 'REGISTRY');

CREATE TABLE "JobSubscription" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "workerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "email" TEXT NOT NULL,
  "kind" "AssignmentKind" NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "JobSubscription_workerId_kind_key" ON "JobSubscription"("workerId","kind");
CREATE INDEX "JobSubscription_kind_idx" ON "JobSubscription"("kind");

CREATE TABLE "JobAlert" (
  "subscriptionId" TEXT NOT NULL REFERENCES "JobSubscription"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "requestId" TEXT NOT NULL REFERENCES "AgencyRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
  "acceptedAt" TIMESTAMP(3),
  PRIMARY KEY ("requestId","subscriptionId")
);
CREATE INDEX "JobAlert_subscriptionId_idx" ON "JobAlert"("subscriptionId");
CREATE INDEX "JobAlert_nextAttemptAt_idx" ON "JobAlert"("nextAttemptAt");
