CREATE TABLE "AgencyPunch" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "workerId" TEXT NOT NULL,
 "requestId" TEXT NOT NULL,
 "kind" TEXT NOT NULL CHECK ("kind" IN ('IN','MEAL_START','MEAL_END','OUT')),
 "sequence" INTEGER NOT NULL CHECK ("sequence">0),
 "recordedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT clock_timestamp(),
 CONSTRAINT "AgencyPunch_requestId_workerId_fkey" FOREIGN KEY ("requestId","workerId")
 REFERENCES "AgencyResponse"("requestId","workerId") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX "AgencyPunch_requestId_workerId_sequence_key" ON "AgencyPunch"("requestId","workerId","sequence");
CREATE INDEX "AgencyPunch_workerId_recordedAt_idx" ON "AgencyPunch"("workerId","recordedAt");
CREATE FUNCTION agency_punch_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP <> 'INSERT' THEN RAISE EXCEPTION 'Original punches cannot be changed'; END IF;
 NEW."recordedAt" := clock_timestamp();
 RETURN NEW;
END;
$$;
CREATE TRIGGER agency_punch_time BEFORE INSERT OR UPDATE OR DELETE ON "AgencyPunch"
 FOR EACH ROW EXECUTE FUNCTION agency_punch_guard();
CREATE TRIGGER agency_punch_clear BEFORE TRUNCATE ON "AgencyPunch"
 FOR EACH STATEMENT EXECUTE FUNCTION agency_punch_guard();
