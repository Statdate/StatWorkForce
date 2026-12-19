ALTER TABLE "User" ADD COLUMN "credentialChecklist" TEXT[] NOT NULL DEFAULT ARRAY['AUTO']::TEXT[];
CREATE TABLE "CredentialReminder" (
  "id" TEXT PRIMARY KEY,
  "credentialId" TEXT NOT NULL REFERENCES "Credential"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "expires" TIMESTAMP(3) NOT NULL,
  "stage" INTEGER NOT NULL,
  "audience" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "retryAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "acceptedAt" TIMESTAMP(3)
);
CREATE UNIQUE INDEX "CredentialReminder_credentialId_expires_stage_audience_key"
  ON "CredentialReminder"("credentialId","expires","stage","audience");
