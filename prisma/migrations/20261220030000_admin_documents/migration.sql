ALTER TABLE "Credential" ADD COLUMN "fileUploadedBy" TEXT;
CREATE TABLE "StaffDocument" (
  "id" TEXT PRIMARY KEY,
  "workerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "checkId" TEXT REFERENCES "AgencyCheck"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "label" TEXT NOT NULL,
  "mime" TEXT NOT NULL,
  "data" BYTEA NOT NULL,
  "uploadedBy" TEXT NOT NULL,
  "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "removedBy" TEXT,
  "removedAt" TIMESTAMP(3)
);
CREATE INDEX "StaffDocument_workerId_removedAt_idx" ON "StaffDocument"("workerId","removedAt");
