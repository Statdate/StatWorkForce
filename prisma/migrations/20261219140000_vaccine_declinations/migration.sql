ALTER TABLE "AgencyCheck" ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "signedAt" TIMESTAMP(3);

CREATE TABLE "VaccineDeclination" (
  "checkId" TEXT NOT NULL REFERENCES "AgencyCheck"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "revision" INTEGER NOT NULL,
  "signerId" TEXT NOT NULL,
  "signature" TEXT NOT NULL,
  "signedAt" TIMESTAMP(3) NOT NULL,
  "facility" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "period" TEXT NOT NULL,
  "statement" TEXT NOT NULL,
  "version" TEXT NOT NULL,
  PRIMARY KEY ("checkId","revision")
);
