ALTER TABLE "User" ADD COLUMN "pushRegistry" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "pushTravel" BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE "EmployeePush" (
  "id" TEXT NOT NULL, "workerId" TEXT NOT NULL, "requestId" TEXT NOT NULL,
  "event" TEXT NOT NULL, "attempts" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP, "acceptedAt" TIMESTAMP(3),
  CONSTRAINT "EmployeePush_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EmployeePush_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "EmployeePush_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "AgencyRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "EmployeePush_workerId_requestId_event_key" ON "EmployeePush"("workerId","requestId","event");
CREATE INDEX "EmployeePush_nextAttemptAt_idx" ON "EmployeePush"("nextAttemptAt");
