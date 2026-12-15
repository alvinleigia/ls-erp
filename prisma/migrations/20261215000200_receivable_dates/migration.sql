BEGIN;
-- Preserve the original schedule. Each event revises just one date on an open line.
CREATE TABLE "OrderReceivableDateChange" (
 "tenantId" text NOT NULL, id text NOT NULL, "orderId" text NOT NULL, "lineId" text NOT NULL,
 kind text NOT NULL CHECK (kind IN ('DUE','EXPECTED')),
 "previousOn" date, "newOn" date,
 reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 1000),
 "requestKey" text NOT NULL, "accountVersion" integer NOT NULL CHECK ("accountVersion">1),
 "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "createdBy" text NOT NULL, "actorName" text NOT NULL,
 PRIMARY KEY ("tenantId",id), UNIQUE ("tenantId","requestKey"), UNIQUE ("tenantId","orderId","accountVersion"),
 FOREIGN KEY ("tenantId","orderId","lineId") REFERENCES "OrderReceivableLine"("tenantId","orderId",id) ON DELETE RESTRICT ON UPDATE CASCADE,
 CHECK ("previousOn" IS DISTINCT FROM "newOn" AND (kind='EXPECTED' OR "newOn" IS NOT NULL))
);
CREATE INDEX "receivable_date_latest" ON "OrderReceivableDateChange" ("tenantId","orderId","lineId",kind,"accountVersion" DESC);
ALTER TABLE "OrderReceivableDateChange" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderReceivableDateChange" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "OrderReceivableDateChange" FOR ALL USING(app.tenant_match("tenantId")) WITH CHECK(app.tenant_match("tenantId"));
CREATE POLICY office_source ON "OrderReceivableDateChange" AS RESTRICTIVE FOR ALL
 USING(app.record_office_allowed("tenantId",'salesOrders',"orderId",nullif(current_setting('app.actor_id',true),'')));
CREATE POLICY record_sharing_read ON "OrderReceivableDateChange" AS RESTRICTIVE FOR SELECT
 USING(app.record_sharing_allowed("tenantId",'salesOrders',"orderId",coalesce(current_setting('app.actor_id',true),''),'READ'));
CREATE POLICY record_sharing_insert ON "OrderReceivableDateChange" AS RESTRICTIVE FOR INSERT
 WITH CHECK(app.record_sharing_allowed("tenantId",'salesOrders',"orderId",coalesce(current_setting('app.actor_id',true),''),'EDIT'));
DO $$ DECLARE g record; BEGIN
 FOR g IN SELECT DISTINCT grantee,privilege_type FROM information_schema.role_table_grants
  WHERE table_schema='public' AND table_name='OrderReceivableCharge' AND grantee<>current_user
   AND privilege_type IN ('SELECT','INSERT') LOOP
  EXECUTE format('GRANT %s ON "OrderReceivableDateChange" TO %I',g.privilege_type,g.grantee);
 END LOOP;
END $$;
CREATE TRIGGER immutable_date_change BEFORE UPDATE OR DELETE ON "OrderReceivableDateChange"
 FOR EACH ROW EXECUTE FUNCTION app.immutable_receivable_record();
CREATE TRIGGER lock_date_change BEFORE INSERT ON "OrderReceivableDateChange"
 FOR EACH ROW EXECUTE FUNCTION app.lock_receivable_write();
CREATE FUNCTION app.guard_receivable_date() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE previous_date date; original_date date; remaining numeric;
BEGIN
 SELECT l."dueOn", l.amount-coalesce((
   SELECT sum(a.amount) FROM "OrderReceiptAllocation" a JOIN "OrderReceipt" p
   ON p."tenantId"=a."tenantId" AND p."orderId"=a."orderId" AND p.id=a."paymentId"
   WHERE a."tenantId"=l."tenantId" AND a."orderId"=l."orderId" AND a."lineId"=l.id AND p.status='POSTED'
 ),0) INTO original_date,remaining FROM "OrderReceivableLine" l
 WHERE l."tenantId"=NEW."tenantId" AND l."orderId"=NEW."orderId" AND l.id=NEW."lineId";
 IF remaining IS NULL OR remaining<=0 OR NOT EXISTS (
   SELECT 1 FROM "OrderReceivable" WHERE "tenantId"=NEW."tenantId" AND "orderId"=NEW."orderId" AND version+1=NEW."accountVersion"
 ) THEN RAISE EXCEPTION 'Date change requires a current, outstanding line'; END IF;
 SELECT "newOn" INTO previous_date FROM "OrderReceivableDateChange"
 WHERE "tenantId"=NEW."tenantId" AND "orderId"=NEW."orderId" AND "lineId"=NEW."lineId" AND kind=NEW.kind
 ORDER BY "accountVersion" DESC LIMIT 1;
 IF NOT FOUND AND NEW.kind='DUE' THEN previous_date:=original_date; END IF;
 IF previous_date IS DISTINCT FROM NEW."previousOn" THEN RAISE EXCEPTION 'Previous date does not match schedule'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app.guard_receivable_date() FROM PUBLIC;
CREATE TRIGGER validate_date_change BEFORE INSERT ON "OrderReceivableDateChange"
 FOR EACH ROW EXECUTE FUNCTION app.guard_receivable_date();
CREATE CONSTRAINT TRIGGER advance_date_version AFTER INSERT ON "OrderReceivableDateChange"
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION app.check_receivable_charge_version();
COMMIT;
