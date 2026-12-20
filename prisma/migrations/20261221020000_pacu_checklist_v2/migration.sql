-- Optional experience and certification context for the expanded PACU assessment.
-- Existing ratings remain untouched until the new application reads an eligible
-- blank draft; the previous deployment remains compatible during the build.
ALTER TABLE "SkillAssessment" ADD COLUMN "pacuDetails" JSONB;
