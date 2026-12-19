CREATE TABLE "SkillAssessment" (
"id" TEXT PRIMARY KEY, "workerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
"specialty" TEXT NOT NULL, "revision" INTEGER NOT NULL DEFAULT 1, "currentKey" TEXT,
"ratings" INTEGER[] NOT NULL, "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
"assignedBy" TEXT NOT NULL, "submittedAt" TIMESTAMP(3), "attestedName" TEXT, "approvedAt" TIMESTAMP(3),
"approvedBy" TEXT, "expires" TIMESTAMP(3), "closedAt" TIMESTAMP(3), "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "SkillAssessment_currentKey_key" ON "SkillAssessment"("currentKey");
CREATE INDEX "SkillAssessment_workerId_assignedAt_idx" ON "SkillAssessment"("workerId","assignedAt");
