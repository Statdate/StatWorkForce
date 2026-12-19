ALTER TYPE "CredentialType" ADD VALUE 'CPAN' BEFORE 'RN_LICENSE';
ALTER TYPE "CredentialType" ADD VALUE 'CAPA' BEFORE 'RN_LICENSE';
ALTER TABLE "StaffEnrollment" ADD COLUMN "declinedAt" TIMESTAMP(3);
CREATE TABLE "AgencyCheck" (
  "id" TEXT PRIMARY KEY, "workerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "key" TEXT NOT NULL, "scope" TEXT NOT NULL DEFAULT '',
  "facilityId" TEXT REFERENCES "AgencyHospital"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "completedOn" TIMESTAMP(3), "expires" TIMESTAMP(3), "updatedAt" TIMESTAMP(3) NOT NULL,
  "updatedBy" TEXT NOT NULL, "active" BOOLEAN NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX "AgencyCheck_workerId_key_scope_key" ON "AgencyCheck"("workerId","key","scope");
CREATE INDEX "AgencyCheck_expires_idx" ON "AgencyCheck"("expires");
CREATE TABLE "ChecklistMail" (
  "workerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "item" TEXT NOT NULL, "window" TEXT NOT NULL, "attempted" TIMESTAMP(3) NOT NULL,
  "accepted" TIMESTAMP(3), "attempts" INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY ("workerId","item","window")
);
ALTER TABLE "Credential" ADD COLUMN "reviewStatus" TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN "reviewedAt" TIMESTAMP(3), ADD COLUMN "reviewedBy" TEXT;
ALTER TABLE "AgencyHospital" ADD COLUMN "clearanceKeys" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
