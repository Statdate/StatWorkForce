-- Demo-only addresses are non-deliverable. Never infer a live login from a sales contact.
UPDATE "User" AS u
SET email = 'hospital-' || right(u."badgeNumber", 2) || '-' || left(u.id, 8) || '@example.invalid'
FROM "AgencyHospital" AS h
WHERE h."portalHospitalId" = u."hospitalId" AND h."isDemo" = TRUE
AND u."accountType" = 'MANAGER' AND u.email IS NULL
AND u."badgeNumber" IN ('DEMO-HOSP-01','DEMO-HOSP-02','DEMO-HOSP-03');
