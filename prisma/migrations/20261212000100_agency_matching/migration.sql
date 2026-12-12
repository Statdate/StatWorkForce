ALTER TABLE "User" ADD COLUMN "phone" TEXT,
  ADD COLUMN "nurseType" TEXT NOT NULL DEFAULT 'RN',
  ADD COLUMN "specialties" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "serviceUnits" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "AgencyHospital" ADD COLUMN "isDemo" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "portalHospitalId" TEXT REFERENCES "Hospital"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE UNIQUE INDEX "AgencyHospital_portalHospitalId_key" ON "AgencyHospital"("portalHospitalId");

CREATE TABLE "AgencyAvailability" (
  "id" TEXT PRIMARY KEY,
  "workerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "startsAt" TIMESTAMP(3) NOT NULL, "endsAt" TIMESTAMP(3) NOT NULL,
  CHECK ("endsAt" > "startsAt")
);
CREATE INDEX "AgencyAvailability_workerId_endsAt_idx" ON "AgencyAvailability"("workerId","endsAt");

CREATE TABLE "AgencyRequest" (
  "id" TEXT PRIMARY KEY,
  "clientId" TEXT NOT NULL REFERENCES "AgencyHospital"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "unit" TEXT NOT NULL, "specialty" TEXT NOT NULL, "nurseType" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL CHECK ("quantity" > 0),
  "startsAt" TIMESTAMP(3) NOT NULL, "endsAt" TIMESTAMP(3) NOT NULL,
  "weeks" INTEGER, "weeklyHours" INTEGER, "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedAt" TIMESTAMP(3), "closedAt" TIMESTAMP(3),
  CHECK ("endsAt" > "startsAt")
);
CREATE INDEX "AgencyRequest_clientId_startsAt_idx" ON "AgencyRequest"("clientId","startsAt");
CREATE INDEX "AgencyRequest_closedAt_startsAt_idx" ON "AgencyRequest"("closedAt","startsAt");

CREATE TABLE "AgencyResponse" (
  "requestId" TEXT NOT NULL REFERENCES "AgencyRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "workerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "interestedAt" TIMESTAMP(3), "matchedAt" TIMESTAMP(3),
  PRIMARY KEY ("requestId","workerId")
);
CREATE INDEX "AgencyResponse_workerId_idx" ON "AgencyResponse"("workerId");

CREATE TABLE "AgencyTask" (
  "id" TEXT PRIMARY KEY,
  "workerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "title" TEXT NOT NULL, "dueAt" DATE NOT NULL, "doneAt" TIMESTAMP(3)
);
CREATE INDEX "AgencyTask_workerId_doneAt_idx" ON "AgencyTask"("workerId","doneAt");
