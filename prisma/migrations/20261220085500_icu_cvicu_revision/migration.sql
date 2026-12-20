-- Upgrade untouched ICU drafts in place. Existing deadlines and assignment IDs
-- are preserved. Partially rated or signed assessments retain revision 1 so
-- no prior rating is deleted or associated with a different clinical skill.
UPDATE "SkillAssessment"
SET "revision" = 2,
    "ratings" = array_fill(-1, ARRAY[145]),
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "specialty" = 'ICU' AND "revision" = 1
  AND "closedAt" IS NULL AND "submittedAt" IS NULL
  AND cardinality("ratings") = 80
  AND NOT EXISTS (SELECT 1 FROM unnest("ratings") AS r(rating) WHERE r.rating IS DISTINCT FROM -1);
