BEGIN;
SET LOCAL lock_timeout='5s';
-- Null keeps all previous schedules unchanged. The map is frozen at opening.
ALTER TABLE "OrderReceivable" ADD COLUMN provisional jsonb;
CREATE TABLE "OrderReceivableEstimate" (
 "tenantId" text NOT NULL, id text NOT NULL, "orderId" text NOT NULL, "sourceKey" text NOT NULL,
 amount numeric(18,4) NOT NULL CHECK(amount>0), reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 1000),
 "requestKey" text NOT NULL, "accountVersion" integer NOT NULL CHECK("accountVersion">1),
 "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "createdBy" text NOT NULL, "actorName" text NOT NULL,
 PRIMARY KEY("tenantId",id), UNIQUE("tenantId","requestKey"), UNIQUE("tenantId","orderId","accountVersion"),
 FOREIGN KEY("tenantId","orderId") REFERENCES "OrderReceivable"("tenantId","orderId") ON DELETE RESTRICT ON UPDATE CASCADE
);
ALTER TABLE "OrderReceivableEstimate" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderReceivableEstimate" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "OrderReceivableEstimate" FOR ALL USING(app.tenant_match("tenantId")) WITH CHECK(app.tenant_match("tenantId"));
CREATE POLICY office_source ON "OrderReceivableEstimate" AS RESTRICTIVE FOR ALL
 USING(app.record_office_allowed("tenantId",'salesOrders',"orderId",nullif(current_setting('app.actor_id',true),'')));
CREATE POLICY record_sharing_read ON "OrderReceivableEstimate" AS RESTRICTIVE FOR SELECT
 USING(app.record_sharing_allowed("tenantId",'salesOrders',"orderId",coalesce(current_setting('app.actor_id',true),''),'READ'));
CREATE POLICY record_sharing_insert ON "OrderReceivableEstimate" AS RESTRICTIVE FOR INSERT
 WITH CHECK(app.record_sharing_allowed("tenantId",'salesOrders',"orderId",coalesce(current_setting('app.actor_id',true),''),'EDIT'));
DO $$ DECLARE g record; BEGIN
 FOR g IN SELECT DISTINCT grantee,privilege_type FROM information_schema.role_table_grants
  WHERE table_schema='public' AND table_name='OrderReceivableCharge' AND grantee<>current_user
   AND privilege_type IN ('SELECT','INSERT') LOOP
  EXECUTE format('GRANT %s ON "OrderReceivableEstimate" TO %I',g.privilege_type,g.grantee);
 END LOOP;
END $$;
CREATE TRIGGER immutable_estimate_change BEFORE UPDATE OR DELETE ON "OrderReceivableEstimate"
 FOR EACH ROW EXECUTE FUNCTION app.immutable_receivable_record();
CREATE TRIGGER lock_estimate_change BEFORE INSERT ON "OrderReceivableEstimate"
 FOR EACH ROW EXECUTE FUNCTION app.lock_receivable_write();

CREATE FUNCTION app.validate_receivable_estimate() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE calculation jsonb; previous_amount numeric;
BEGIN
 SELECT o.snapshot->'calculation' INTO calculation FROM "OrderReceivable" a
 JOIN "SalesOrder" o ON o."tenantId"=a."tenantId" AND o.id=a."orderId"
 WHERE a."tenantId"=NEW."tenantId" AND a."orderId"=NEW."orderId" AND a.version+1=NEW."accountVersion" AND a.provisional ? NEW."sourceKey";
 IF calculation IS NULL OR round(NEW.amount,length(split_part(calculation->>'totalKnown','.',2)))<>NEW.amount
   OR EXISTS (SELECT 1 FROM "OrderReceivableCharge" WHERE "tenantId"=NEW."tenantId" AND "orderId"=NEW."orderId" AND "sourceKey"=NEW."sourceKey")
   THEN RAISE EXCEPTION 'Only current unconfirmed estimates can change'; END IF;
 SELECT amount INTO previous_amount FROM "OrderReceivableEstimate"
 WHERE "tenantId"=NEW."tenantId" AND "orderId"=NEW."orderId" AND "sourceKey"=NEW."sourceKey" ORDER BY "accountVersion" DESC LIMIT 1;
 IF NEW.amount=coalesce(previous_amount,(calculation->'charges'->(split_part(NEW."sourceKey",':',2)::integer)->>'amount')::numeric)
   THEN RAISE EXCEPTION 'Estimate has not changed'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app.validate_receivable_estimate() FROM PUBLIC;
CREATE TRIGGER validate_estimate BEFORE INSERT ON "OrderReceivableEstimate"
 FOR EACH ROW EXECUTE FUNCTION app.validate_receivable_estimate();
CREATE CONSTRAINT TRIGGER advance_estimate_version AFTER INSERT ON "OrderReceivableEstimate"
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION app.check_receivable_charge_version();

-- Preserve the pending-extra guards. Only the signed-off amount becomes a line.
CREATE OR REPLACE FUNCTION app.guard_receivable_charge() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE s jsonb; charge jsonb; line "OrderReceivableLine"; digits integer; base_lines integer; additions integer; current_version integer; held jsonb;
BEGIN
 SELECT snapshot INTO s FROM "SalesOrder" WHERE "tenantId"=NEW."tenantId" AND id=NEW."orderId" FOR UPDATE;
 charge:=s->'calculation'->'charges'->(split_part(NEW."sourceKey",':',2)::integer);
 digits:=length(split_part(s->'calculation'->>'totalKnown','.',2));
 SELECT version, provisional INTO current_version, held FROM "OrderReceivable" WHERE "tenantId"=NEW."tenantId" AND "orderId"=NEW."orderId";
 IF charge IS NULL OR charge->>'included' IS DISTINCT FROM 'false'
  OR (NOT coalesce(held ? NEW."sourceKey",false) AND
      (charge->>'kind' IS DISTINCT FROM 'TBD' OR charge->'amount' IS DISTINCT FROM 'null'::jsonb)) OR charge->>'label' IS DISTINCT FROM NEW.label
  OR round(NEW.amount,digits)<>NEW.amount OR NEW."accountVersion" IS DISTINCT FROM current_version+1 THEN
  RAISE EXCEPTION 'Confirm only an unpriced saved extra in the order currency precision';
 END IF;
 IF NEW.amount>0 THEN
  SELECT * INTO line FROM "OrderReceivableLine" WHERE "tenantId"=NEW."tenantId" AND "orderId"=NEW."orderId" AND id=NEW."lineId";
  SELECT count(*) INTO base_lines FROM jsonb_array_elements(CASE WHEN jsonb_array_length(s->'calculation'->'instalments')>0
   THEN s->'calculation'->'instalments' ELSE jsonb_build_array(jsonb_build_object('amount',s->'calculation'->>'consideration')) END) r WHERE (r->>'amount')::numeric>0;
  SELECT base_lines+count(*) INTO base_lines FROM jsonb_array_elements(s->'calculation'->'charges') r
   WHERE (r->>'included')::boolean=false AND (r->>'amount')::numeric>0;
  SELECT count(*) INTO additions FROM "OrderReceivableCharge" WHERE "tenantId"=NEW."tenantId" AND "orderId"=NEW."orderId" AND amount>0;
  SELECT base_lines-count(*) INTO base_lines FROM jsonb_object_keys(held);
  IF (held ? NEW."sourceKey" AND line.category IS DISTINCT FROM held->NEW."sourceKey"->>'category')
    OR line.id IS NULL OR line.position<>base_lines+additions OR line.label IS DISTINCT FROM NEW.label OR line.amount<>NEW.amount OR line."dueOn" IS DISTINCT FROM NEW."dueOn" THEN
   RAISE EXCEPTION 'Confirmed charge must match its new schedule line';
  END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app.guard_receivable_charge() FROM PUBLIC;


CREATE OR REPLACE FUNCTION app.guard_order_receivable() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE source "SalesOrder"; expected numeric; withheld numeric:=0; entry record; charge jsonb;
BEGIN
 SELECT * INTO source FROM "SalesOrder" WHERE "tenantId"=NEW."tenantId" AND id=NEW."orderId" FOR UPDATE;
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Receivable terms are immutable'; END IF;
 IF NEW.provisional IS NOT NULL THEN
  IF jsonb_typeof(NEW.provisional)<>'object' OR NEW.provisional='{}'::jsonb THEN RAISE EXCEPTION 'Specify provisional charges'; END IF;
  FOR entry IN SELECT * FROM jsonb_each(NEW.provisional) LOOP
   IF entry.key !~ '^charge:(0|[1-9][0-9]{0,2})$' OR coalesce(entry.value->>'category','') NOT IN
    ('ADDITIONAL','STATUTORY','MAINTENANCE','TAX','DEPOSIT','OTHER') OR length(btrim(coalesce(entry.value->>'reason',''))) NOT BETWEEN 1 AND 1000
    THEN RAISE EXCEPTION 'Invalid provisional charge details'; END IF;
   charge:=source.snapshot->'calculation'->'charges'->(split_part(entry.key,':',2)::integer);
   IF charge->>'included' IS DISTINCT FROM 'false' OR coalesce((charge->>'amount')::numeric,0)<=0
    THEN RAISE EXCEPTION 'Only separately priced extras can be provisional'; END IF;
   withheld:=withheld+(charge->>'amount')::numeric;
  END LOOP;
 END IF;
 IF TG_OP='INSERT' THEN
  IF source.status IS DISTINCT FROM 'CONFIRMED' OR NEW.currency IS DISTINCT FROM source.currency OR NEW.version<>1
   OR NEW.total IS DISTINCT FROM (source.snapshot->'calculation'->>'totalKnown')::numeric-withheld THEN
   RAISE EXCEPTION 'Receivables require the known total of a confirmed order';
  END IF;
  RETURN NEW;
 END IF;
 IF TG_OP='UPDATE' AND NEW.version=OLD.version+1
  AND (to_jsonb(NEW)-ARRAY['version','total'])=(to_jsonb(OLD)-ARRAY['version','total']) THEN
  SELECT (source.snapshot->'calculation'->>'totalKnown')::numeric-withheld+coalesce(sum(amount),0) INTO expected
   FROM "OrderReceivableCharge" WHERE "tenantId"=NEW."tenantId" AND "orderId"=NEW."orderId";
  IF NEW.total=expected THEN RETURN NEW; END IF;
 END IF;
 RAISE EXCEPTION 'Receivable terms are immutable; total changes require saved charge confirmations';
END $$;
COMMIT;
