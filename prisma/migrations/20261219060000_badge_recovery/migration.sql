ALTER TABLE "StaffEnrollment" ADD COLUMN "resetDigest" TEXT,
 ADD COLUMN "resetUntil" TIMESTAMP(3), ADD COLUMN "resetVersion" TIMESTAMP(3);
CREATE UNIQUE INDEX "StaffEnrollment_resetDigest_key" ON "StaffEnrollment"("resetDigest");
