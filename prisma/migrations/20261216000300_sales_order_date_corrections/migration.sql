BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE "SalesOrderDateCorrection" (
 "tenantId" text NOT NULL, id text NOT NULL, "orderId" text NOT NULL, "orderVersion" integer NOT NULL CHECK ("orderVersion">0),
 kind text NOT NULL CHECK (kind IN ('APPLY','REQUEST','APPROVE','REJECT','WITHDRAW')),
 "requestKey" text NOT NULL, "proposalId" text,
 "oldDate" date NOT NULL, "newDate" date NOT NULL CHECK ("newDate">=DATE '0001-01-01' AND "newDate"<>"oldDate"),
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 1000),
 "impactHash" text NOT NULL CHECK ("impactHash" ~ '^[a-f0-9]{64}$'),
 "actorId" text NOT NULL, "actorName" text NOT NULL, "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY ("tenantId",id), UNIQUE ("tenantId","requestKey"), UNIQUE ("tenantId","proposalId"),
 FOREIGN KEY ("tenantId","orderId") REFERENCES "SalesOrder"("tenantId",id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 FOREIGN KEY ("tenantId","proposalId") REFERENCES "SalesOrderDateCorrection"("tenantId",id),
 CHECK (("proposalId" IS NULL)=(kind IN ('APPLY','REQUEST')))
);
CREATE INDEX "SalesOrderDateCorrection_tenantId_orderId_createdAt_idx" ON "SalesOrderDateCorrection"("tenantId","orderId","createdAt");
ALTER TABLE "SalesOrderDateCorrection" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SalesOrderDateCorrection" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "SalesOrderDateCorrection" USING(app.tenant_match("tenantId")) WITH CHECK(app.tenant_match("tenantId"));
CREATE POLICY office_source ON "SalesOrderDateCorrection" AS RESTRICTIVE
 USING(app.record_office_allowed("tenantId",'salesOrders',"orderId",nullif(current_setting('app.actor_id',true),'')));
CREATE POLICY record_sharing_read ON "SalesOrderDateCorrection" AS RESTRICTIVE FOR SELECT
 USING(app.record_sharing_allowed("tenantId",'salesOrders',"orderId",coalesce(current_setting('app.actor_id',true),''),'READ'));
CREATE POLICY record_sharing_insert ON "SalesOrderDateCorrection" AS RESTRICTIVE FOR INSERT
 WITH CHECK(app.record_sharing_allowed("tenantId",'salesOrders',"orderId",coalesce(current_setting('app.actor_id',true),''),'EDIT'));
-- Hosted defaults can grant writes to newly created public tables.
-- Limit this event log to the app's read and append operations.
REVOKE ALL ON "SalesOrderDateCorrection" FROM PUBLIC;
DO $$ DECLARE u text; BEGIN
 FOREACH u IN ARRAY ARRAY['anon','authenticated','service_role','prisma_app','crm_test_runtime'] LOOP
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=u) THEN
   EXECUTE format('REVOKE ALL ON "SalesOrderDateCorrection" FROM %I',u);
   IF u IN ('prisma_app','crm_test_runtime') THEN
    EXECUTE format('GRANT SELECT, INSERT ON "SalesOrderDateCorrection" TO %I',u);
   END IF;
  END IF;
 END LOOP;
END $$;
CREATE TRIGGER immutable_correction BEFORE UPDATE OR DELETE ON "SalesOrderDateCorrection"
 FOR EACH ROW EXECUTE FUNCTION app.preserve_sales_order_event();

-- Retain the original reference generator and reference lock. The order
-- guard permits a date change only from its matching, append-only event.
DROP TRIGGER order_reference ON "SalesOrder";
CREATE TRIGGER order_reference BEFORE INSERT OR UPDATE OF reference ON "SalesOrder"
 FOR EACH ROW EXECUTE FUNCTION app.assign_sales_order_reference();
CREATE OR REPLACE FUNCTION app.preserve_sales_order() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='UPDATE' AND NEW."orderedOn" IS DISTINCT FROM OLD."orderedOn" THEN
  IF pg_trigger_depth()>1 AND NEW.version=OLD.version+1 AND OLD.status IN ('DRAFT','CONFIRMED')
   AND (to_jsonb(NEW)-ARRAY['orderedOn','version','updatedAt'])=(to_jsonb(OLD)-ARRAY['orderedOn','version','updatedAt'])
   AND EXISTS (SELECT 1 FROM "SalesOrderDateCorrection" c WHERE c."tenantId"=OLD."tenantId" AND c."orderId"=OLD.id
    AND c."orderVersion"=OLD.version AND c."oldDate"=OLD."orderedOn" AND c."newDate"=NEW."orderedOn"
    AND c.kind IN ('APPLY','APPROVE') AND c."actorId"=current_setting('app.actor_id',true))
  THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'Order reference and date are immutable outside a correction' USING ERRCODE='23514';
 END IF;
 IF TG_OP='UPDATE' AND (to_jsonb(OLD)-ARRAY['sharingPolicyId','updatedAt'])=(to_jsonb(NEW)-ARRAY['sharingPolicyId','updatedAt']) THEN RETURN NEW; END IF;
 IF TG_OP='INSERT' THEN
  IF NEW.status<>'DRAFT' OR NEW.version<>1 THEN RAISE EXCEPTION 'Sales orders must start as drafts'; END IF;
  RETURN NEW;
 END IF;
 IF TG_OP='UPDATE' THEN
  IF (to_jsonb(OLD)-'status'-'version'-'updatedAt'-'participantAcceptance')=(to_jsonb(NEW)-'status'-'version'-'updatedAt'-'participantAcceptance')
   AND NEW.version=OLD.version+1
   AND ((OLD.status='DRAFT' AND NEW.status IN ('CONFIRMED','CANCELLED')) OR (OLD.status='CONFIRMED' AND NEW.status='CANCELLED')) THEN RETURN NEW; END IF;
 END IF;
 RAISE EXCEPTION 'Sales order snapshot is immutable or transition is invalid';
END; $$;

CREATE FUNCTION app.apply_order_date_correction() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE s "SalesOrder"; p "SalesOrderDateCorrection"; today date; needs_review boolean;
BEGIN
 SELECT * INTO s FROM "SalesOrder" WHERE "tenantId"=NEW."tenantId" AND id=NEW."orderId" FOR UPDATE;
 IF s.id IS NULL OR s.status='CANCELLED' OR s.reference IS NULL OR s.version<>NEW."orderVersion"
  OR s."orderedOn" IS DISTINCT FROM NEW."oldDate" OR NEW."actorId" IS DISTINCT FROM nullif(current_setting('app.actor_id',true),'')
 THEN RAISE EXCEPTION 'Stale or invalid order date correction'; END IF;
 SELECT (clock_timestamp() AT TIME ZONE coalesce((SELECT "timeZone" FROM "AppSetting" WHERE "tenantId"=s."tenantId"),'UTC'))::date INTO today;
 IF NEW."newDate">today THEN RAISE EXCEPTION 'Future order date'; END IF;
 IF NEW."proposalId" IS NOT NULL THEN
  SELECT * INTO p FROM "SalesOrderDateCorrection" WHERE "tenantId"=s."tenantId" AND "orderId"=s.id AND id=NEW."proposalId" AND kind='REQUEST';
  IF p.id IS NULL OR p."orderVersion"<>s.version OR p."oldDate"<>NEW."oldDate" OR p."newDate"<>NEW."newDate"
   OR p."impactHash"<>NEW."impactHash" OR ((NEW.kind='WITHDRAW')<>(NEW."actorId"=p."actorId"))
  THEN RAISE EXCEPTION 'Invalid correction decision'; END IF;
  IF NEW.kind IN ('REJECT','WITHDRAW') THEN RETURN NEW; END IF;
 END IF;
 IF EXISTS(SELECT 1 FROM "CustomerInvoice" WHERE "tenantId"=s."tenantId" AND "orderId"=s.id AND status<>'CANCELLED' AND "invoiceDate"<NEW."newDate")
 THEN RAISE EXCEPTION 'Order date conflicts with an invoice'; END IF;
 needs_review:=EXISTS(SELECT 1 FROM "OrderReceipt" WHERE "tenantId"=s."tenantId" AND "orderId"=s.id)
  OR EXISTS(SELECT 1 FROM "CustomerInvoice" WHERE "tenantId"=s."tenantId" AND "orderId"=s.id AND status IN ('POSTED','CREDITED'));
 IF needs_review AND NEW.kind='APPLY' THEN RAISE EXCEPTION 'Independent approval required'; END IF;
 IF NEW.kind='REQUEST' THEN RETURN NEW; END IF;
 UPDATE "SalesOrder" SET "orderedOn"=NEW."newDate",version=version+1,"updatedAt"=clock_timestamp()
  WHERE "tenantId"=s."tenantId" AND id=s.id AND version=s.version;
 IF NOT FOUND THEN RAISE EXCEPTION 'Order correction failed'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app.apply_order_date_correction() FROM PUBLIC;
CREATE TRIGGER apply_correction AFTER INSERT ON "SalesOrderDateCorrection"
 FOR EACH ROW EXECUTE FUNCTION app.apply_order_date_correction();
COMMIT;
