CREATE TABLE "StaffEnrollment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "nurseType" TEXT NOT NULL,
    "specialty" TEXT NOT NULL,
    "preference" TEXT,
    "notes" TEXT,
    "passwordHash" TEXT,
    "tokenHash" TEXT,
    "expiresAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "StaffEnrollment_email_key" ON "StaffEnrollment"("email");
CREATE UNIQUE INDEX "StaffEnrollment_tokenHash_key" ON "StaffEnrollment"("tokenHash");
