CREATE TYPE "InquiryType" AS ENUM ('NURSE', 'HOSPITAL', 'GENERAL');

CREATE TABLE "StaffingInquiry" (
    "id" TEXT NOT NULL,
    "type" "InquiryType" NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffingInquiry_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "StaffingInquiry_createdAt_idx" ON "StaffingInquiry"("createdAt");
