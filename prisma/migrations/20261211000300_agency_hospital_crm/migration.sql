-- CreateEnum
CREATE TYPE "AgencyHospitalStatus" AS ENUM (
    'PROSPECT',
    'INQUIRY_RECEIVED',
    'CONTACTED',
    'FOLLOW_UP_REQUIRED',
    'VENDOR_ONBOARDING',
    'CONTRACT_PENDING',
    'APPROVED',
    'ACTIVE_CLIENT',
    'INACTIVE'
);

-- CreateTable
CREATE TABLE "AgencyHospital" (
    "id" TEXT NOT NULL,
    "facilityName" TEXT NOT NULL,
    "healthSystem" TEXT,
    "website" TEXT,
    "address" TEXT,
    "city" TEXT,
    "state" TEXT NOT NULL DEFAULT 'CA',
    "primaryContactName" TEXT,
    "primaryContactTitle" TEXT,
    "primaryContactEmail" TEXT,
    "primaryContactPhone" TEXT,
    "staffingContactName" TEXT,
    "staffingContactEmail" TEXT,
    "staffingContactPhone" TEXT,
    "procurementContactName" TEXT,
    "procurementContactEmail" TEXT,
    "hrContactName" TEXT,
    "hrContactEmail" TEXT,
    "vendorManagementSystem" TEXT,
    "vendorRequirements" TEXT,
    "insuranceRequirements" TEXT,
    "paymentTerms" TEXT,
    "internalNotes" TEXT,
    "status" "AgencyHospitalStatus" NOT NULL DEFAULT 'PROSPECT',
    "followUpAt" DATE,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgencyHospital_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AgencyHospital_status_archivedAt_updatedAt_idx" ON "AgencyHospital"("status", "archivedAt", "updatedAt");
CREATE INDEX "AgencyHospital_followUpAt_archivedAt_idx" ON "AgencyHospital"("followUpAt", "archivedAt");
