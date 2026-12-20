CREATE TABLE "LearningAttempt" (
  "id" TEXT NOT NULL,
  "checkId" TEXT NOT NULL,
  "revision" INTEGER NOT NULL,
  "title" TEXT NOT NULL,
  "correct" INTEGER NOT NULL,
  "total" INTEGER NOT NULL,
  "passed" BOOLEAN NOT NULL,
  "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LearningAttempt_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "LearningAttempt_checkId_completedAt_idx" ON "LearningAttempt"("checkId","completedAt");
ALTER TABLE "LearningAttempt" ADD CONSTRAINT "LearningAttempt_checkId_fkey" FOREIGN KEY ("checkId") REFERENCES "AgencyCheck"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
