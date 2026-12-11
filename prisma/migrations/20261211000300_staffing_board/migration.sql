CREATE TABLE "StaffingNeed" (
  "id" TEXT PRIMARY KEY,
  "hospitalId" TEXT NOT NULL REFERENCES "Hospital"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "facilityKey" TEXT NOT NULL,
  "specialty" TEXT NOT NULL,
  "startTime" TIMESTAMP(3) NOT NULL,
  "endTime" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StaffingNeed_positive_shift" CHECK ("endTime" > "startTime")
);
CREATE INDEX "StaffingNeed_hospitalId_startTime_idx" ON "StaffingNeed"("hospitalId", "startTime");

CREATE TABLE "StaffingSlot" (
  "id" TEXT PRIMARY KEY,
  "needId" TEXT NOT NULL REFERENCES "StaffingNeed"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "position" INTEGER NOT NULL,
  "nurseKey" TEXT
);
CREATE UNIQUE INDEX "StaffingSlot_needId_position_key" ON "StaffingSlot"("needId", "position");
CREATE UNIQUE INDEX "StaffingSlot_needId_nurseKey_key" ON "StaffingSlot"("needId", "nurseKey");
CREATE INDEX "StaffingSlot_nurseKey_idx" ON "StaffingSlot"("nurseKey");

-- Add fictional examples only to existing admin workspaces.
WITH templates(id, facility, specialty, day_offset, starts, ends, slots, assigned) AS (
  VALUES
    ('pacu-am', 'mid-city', 'PACU', 1, TIME '07:00', TIME '15:30', 3, 'maya'),
    ('preop-am', 'pasadena', 'PreOp', 1, TIME '06:00', TIME '14:30', 2, NULL),
    ('pacu-pm', 'burbank', 'PACU', 2, TIME '13:00', TIME '21:30', 2, 'jordan'),
    ('icu-night', 'pasadena', 'ICU', 2, TIME '19:00', TIME '07:00', 1, NULL)
), local_day AS (
  SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'America/Los_Angeles')::date AS day
), seeded AS (
  INSERT INTO "StaffingNeed" ("id", "hospitalId", "facilityKey", "specialty", "startTime", "endTime")
  SELECT 'staffing-example-' || h."id" || '-' || t.id, h."id", t.facility, t.specialty,
    ((d.day + t.day_offset + t.starts) AT TIME ZONE 'America/Los_Angeles') AT TIME ZONE 'UTC',
    ((d.day + t.day_offset + CASE WHEN t.ends <= t.starts THEN 1 ELSE 0 END + t.ends) AT TIME ZONE 'America/Los_Angeles') AT TIME ZONE 'UTC'
  FROM "Hospital" h CROSS JOIN templates t CROSS JOIN local_day d
  WHERE EXISTS (SELECT 1 FROM "User" u WHERE u."hospitalId" = h."id" AND u."accountType" = 'ADMIN' AND u."isActive")
  RETURNING "id", "hospitalId"
)
INSERT INTO "StaffingSlot" ("id", "needId", "position", "nurseKey")
SELECT s."id" || '-' || n.position, s."id", n.position, CASE WHEN n.position = 1 THEN t.assigned END
FROM seeded s JOIN templates t ON s."id" = 'staffing-example-' || s."hospitalId" || '-' || t.id
CROSS JOIN LATERAL generate_series(1, t.slots) n(position);
