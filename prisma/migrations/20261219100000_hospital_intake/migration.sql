CREATE TABLE "HospitalIntake" (
  "id" TEXT PRIMARY KEY, "source" TEXT NOT NULL UNIQUE, "recipient" TEXT NOT NULL,
  "sentBy" TEXT NOT NULL, "digest" TEXT UNIQUE, "expiresAt" TIMESTAMP(3) NOT NULL,
  "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "sentAt" TIMESTAMP(3),
  "submittedAt" TIMESTAMP(3), "answers" JSONB, "reviewedAt" TIMESTAMP(3), "facilityId" TEXT
);
