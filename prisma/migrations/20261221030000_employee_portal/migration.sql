ALTER TABLE "User" ADD COLUMN "referralCode" TEXT, ADD COLUMN "portalPreferences" JSONB;
CREATE UNIQUE INDEX "User_referralCode_key" ON "User"("referralCode");
CREATE TABLE "EmployeePortalRequest" (
 "id" TEXT PRIMARY KEY, "workerId" TEXT NOT NULL, "submissionKey" TEXT NOT NULL, "kind" TEXT NOT NULL, "category" TEXT NOT NULL, "subject" TEXT NOT NULL, "details" TEXT NOT NULL,
 "assignmentId" TEXT, "amountCents" INTEGER, "expenseDate" DATE, "receipt" BYTEA, "receiptMime" TEXT, "status" TEXT NOT NULL DEFAULT 'SUBMITTED', "reviewNote" TEXT, "reviewedBy" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "EmployeePortalRequest_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "EmployeePortalRequest_submissionKey_key" ON "EmployeePortalRequest"("submissionKey");
CREATE INDEX "EmployeePortalRequest_workerId_createdAt_idx" ON "EmployeePortalRequest"("workerId","createdAt");
CREATE INDEX "EmployeePortalRequest_status_createdAt_idx" ON "EmployeePortalRequest"("status","createdAt");
CREATE TABLE "EmployeePortalDocument" (
 "id" TEXT PRIMARY KEY, "workerId" TEXT NOT NULL, "kind" TEXT NOT NULL, "title" TEXT NOT NULL, "documentDate" DATE NOT NULL, "data" BYTEA NOT NULL, "publishedBy" TEXT NOT NULL,
 "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "archivedAt" TIMESTAMP(3),
 CONSTRAINT "EmployeePortalDocument_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "EmployeePortalDocument_workerId_kind_documentDate_idx" ON "EmployeePortalDocument"("workerId","kind","documentDate");
CREATE TABLE "EmployeeReferral" (
 "id" TEXT PRIMARY KEY, "workerId" TEXT NOT NULL, "applicationId" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "activatedAt" TIMESTAMP(3),
 CONSTRAINT "EmployeeReferral_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "EmployeeReferral_applicationId_key" ON "EmployeeReferral"("applicationId");
CREATE INDEX "EmployeeReferral_workerId_createdAt_idx" ON "EmployeeReferral"("workerId","createdAt");
