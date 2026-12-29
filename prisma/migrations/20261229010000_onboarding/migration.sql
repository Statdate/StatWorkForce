CREATE TABLE "OnboardingEvent" (
  "id" SERIAL PRIMARY KEY,
  "workerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "scope" TEXT NOT NULL DEFAULT '',
  "step" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "due" TEXT,
  "reference" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "OnboardingEvent_workerId_scope_id_idx" ON "OnboardingEvent"("workerId","scope","id");
