BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE "SalesOrderAmendment" (
 "tenantId" text NOT NULL, id text NOT NULL, "orderId" text NOT NULL, "orderVersion" integer NOT NULL CHECK ("orderVersion">0),
 kind text NOT NULL CHECK (kind IN ('REQUEST','APPROVE','REJECT','WITHDRAW')),
 "requestKey" text NOT NULL, "proposalId" text,
 changes jsonb NOT NULL CHECK(jsonb_typeof(changes)='object'),
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 1000),
 "impactHash" text NOT NULL CHECK ("impactHash" ~ '^[a-f0-9]{64}$'),
 "actorId" text NOT NULL, "actorName" text NOT NULL, "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY ("tenantId",id), UNIQUE ("tenantId","requestKey"), UNIQUE ("tenantId","proposalId"),
 FOREIGN KEY ("tenantId","orderId") REFERENCES "SalesOrder"("tenantId",id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 FOREIGN KEY ("tenantId","proposalId") REFERENCES "SalesOrderAmendment"("tenantId",id),
 CHECK (("proposalId" IS NULL)=(kind='REQUEST'))
);
CREATE INDEX "SalesOrderAmendment_tenantId_orderId_createdAt_idx" ON "SalesOrderAmendment"("tenantId","orderId","createdAt");
ALTER TABLE "SalesOrderAmendment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SalesOrderAmendment" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "SalesOrderAmendment" USING(app.tenant_match("tenantId")) WITH CHECK(app.tenant_match("tenantId"));
CREATE POLICY office_source ON "SalesOrderAmendment" AS RESTRICTIVE
 USING(app.record_office_allowed("tenantId",'salesOrders',"orderId",nullif(current_setting('app.actor_id',true),'')));
CREATE POLICY record_sharing_read ON "SalesOrderAmendment" AS RESTRICTIVE FOR SELECT
 USING(app.record_sharing_allowed("tenantId",'salesOrders',"orderId",coalesce(current_setting('app.actor_id',true),''),'READ'));
CREATE POLICY record_sharing_insert ON "SalesOrderAmendment" AS RESTRICTIVE FOR INSERT
 WITH CHECK(app.record_sharing_allowed("tenantId",'salesOrders',"orderId",coalesce(current_setting('app.actor_id',true),''),'EDIT'));
-- Hosted defaults can grant writes to newly created public tables.
-- Limit this event log to the app's read and append operations.
REVOKE ALL ON "SalesOrderAmendment" FROM PUBLIC;
DO $$ DECLARE u text; BEGIN
 FOREACH u IN ARRAY ARRAY['anon','authenticated','service_role','prisma_app','crm_test_runtime'] LOOP
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=u) THEN
   EXECUTE format('REVOKE ALL ON "SalesOrderAmendment" FROM %I',u);
   IF u IN ('prisma_app','crm_test_runtime') THEN
    EXECUTE format('GRANT SELECT, INSERT ON "SalesOrderAmendment" TO %I',u);
   END IF;
  END IF;
 END LOOP;
END $$;
CREATE TRIGGER immutable_amendment BEFORE UPDATE OR DELETE ON "SalesOrderAmendment"
 FOR EACH ROW EXECUTE FUNCTION app.preserve_sales_order_event();


-- Never accept an entire order from the caller. The linked quotation is immutable.
CREATE FUNCTION app.amended_order_snapshot(s jsonb, patch jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
 SELECT jsonb_set(jsonb_set(jsonb_set(s,'{participants}',patch->'participants'),'{content,charges}',patch->'charges'),'{calculation}',patch->'calculation')
$$;

CREATE OR REPLACE FUNCTION app.preserve_sales_order() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='UPDATE' AND NEW.snapshot IS DISTINCT FROM OLD.snapshot THEN
  IF pg_trigger_depth()>1 AND OLD.status='CONFIRMED' AND NEW.version=OLD.version+1
   AND (to_jsonb(OLD)-ARRAY['snapshot','version','updatedAt'])=(to_jsonb(NEW)-ARRAY['snapshot','version','updatedAt'])
   AND EXISTS(SELECT 1 FROM "SalesOrderAmendment" a WHERE a."tenantId"=OLD."tenantId" AND a."orderId"=OLD.id
      AND a.kind='APPROVE' AND a."orderVersion"=OLD.version AND a."actorId"=current_setting('app.actor_id',true)
      AND NEW.snapshot=app.amended_order_snapshot(OLD.snapshot,a.changes->'after'))
  THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'Sales order snapshot is immutable outside an approved amendment';
 END IF;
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


CREATE FUNCTION app.apply_order_amendment() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
 s "SalesOrder"; p "SalesOrderAmendment"; b jsonb; a jsonb; c jsonb; d jsonb;
 idx integer; delta numeric:=0; n integer;
BEGIN
 SELECT * INTO s FROM "SalesOrder" WHERE "tenantId"=NEW."tenantId" AND id=NEW."orderId" FOR UPDATE;
 IF s.id IS NULL OR s.status<>'CONFIRMED' OR s.version<>NEW."orderVersion"
   OR NEW."actorId" IS DISTINCT FROM nullif(current_setting('app.actor_id',true),'')
 THEN RAISE EXCEPTION 'Stale or invalid order amendment'; END IF;
 IF NEW.kind='REQUEST' THEN
  IF EXISTS(SELECT 1 FROM "SalesOrderAmendment" r WHERE r."tenantId"=s."tenantId" AND r."orderId"=s.id
    AND r.kind='REQUEST' AND r.id<>NEW.id AND r."orderVersion"=s.version
    AND NOT EXISTS(SELECT FROM "SalesOrderAmendment" e WHERE e."tenantId"=r."tenantId" AND e."proposalId"=r.id))
  THEN RAISE EXCEPTION 'Pending order amendment'; END IF;
 ELSE
  SELECT * INTO p FROM "SalesOrderAmendment" WHERE "tenantId"=s."tenantId" AND "orderId"=s.id AND id=NEW."proposalId" AND kind='REQUEST';
  IF p.id IS NULL OR p."orderVersion"<>s.version OR NEW.changes<>p.changes OR p."impactHash"<>NEW."impactHash"
    OR ((NEW.kind='WITHDRAW')<>(NEW."actorId"=p."actorId"))
  THEN RAISE EXCEPTION 'Invalid amendment decision'; END IF;
  IF NEW.kind<>'APPROVE' THEN RETURN NEW; END IF;
 END IF;
 IF EXISTS(SELECT FROM "OrderReceivable" WHERE "tenantId"=s."tenantId" AND "orderId"=s.id)
   OR EXISTS(SELECT FROM "CustomerInvoice" WHERE "tenantId"=s."tenantId" AND "orderId"=s.id)
   OR EXISTS(SELECT FROM "SalesOrderTaxAcceptance" WHERE "tenantId"=s."tenantId" AND "orderId"=s.id)
 THEN RAISE EXCEPTION 'Financial records prevent this amendment'; END IF;

 b:=NEW.changes->'before'; a:=NEW.changes->'after';
 IF b IS DISTINCT FROM jsonb_build_object('participants',s.snapshot->'participants','charges',s.snapshot#>'{content,charges}','calculation',s.snapshot->'calculation')
    OR a IS NULL OR a=b
    OR ((a->'participants')-'participants') IS DISTINCT FROM ((b->'participants')-'participants')
    OR jsonb_typeof(a#>'{participants,participants}') IS DISTINCT FROM 'array'
    OR jsonb_typeof(a->'charges') IS DISTINCT FROM 'array'
    OR jsonb_array_length(a->'charges')<>jsonb_array_length(b->'charges')
    OR ((a->'calculation')-ARRAY['charges','extras','totalKnown','groups']) IS DISTINCT FROM
       ((b->'calculation')-ARRAY['charges','extras','totalKnown','groups'])
 THEN RAISE EXCEPTION 'Invalid amendment scope'; END IF;
 -- Existing customer identities, addresses, and role evidence are never replaced.
 n:=jsonb_array_length(b#>'{participants,participants}');
 IF n IS NULL OR n<1 OR jsonb_array_length(a#>'{participants,participants}') NOT BETWEEN n AND 100
 THEN RAISE EXCEPTION 'Invalid participant count'; END IF;
 FOR idx IN 0..jsonb_array_length(a#>'{participants,participants}')-1 LOOP
  d:=(a#>'{participants,participants}')->idx;
  IF idx<n THEN
   IF d IS DISTINCT FROM (b#>'{participants,participants}')->idx THEN RAISE EXCEPTION 'Existing participant changed'; END IF;
  ELSIF d->>'role' IS DISTINCT FROM 'ADDITIONAL_CUSTOMER' OR NOT EXISTS(
   SELECT FROM "CrmQuotation" q JOIN "CrmOpportunityParticipant" x ON x."tenantId"=q."tenantId" AND x."opportunityId"=q."opportunityId"
   WHERE q."tenantId"=s."tenantId" AND q.id=s."quotationId" AND x.role='ADDITIONAL_CUSTOMER'
    AND (CASE WHEN d#>>'{party,kind}'='PERSON' THEN x."contactId" ELSE x."accountId" END)=d#>>'{party,id}'
    AND x.details->>'name'=d#>>'{party,name}')
  THEN RAISE EXCEPTION 'Applicant must come from the linked opportunity'; END IF;
 END LOOP;
 IF EXISTS(SELECT FROM jsonb_array_elements(a#>'{participants,participants}') v GROUP BY v->>'role',v#>>'{party,kind}',v#>>'{party,id}' HAVING count(*)>1)
 THEN RAISE EXCEPTION 'Duplicate participant'; END IF;
 FOR idx IN 0..jsonb_array_length(b#>'{calculation,charges}')-1 LOOP
  c:=b->'charges'->idx; d:=a->'charges'->idx;
  IF c IS DISTINCT FROM d THEN
   IF c->>'included' IS DISTINCT FROM 'false' OR c->>'kind'='TBD' OR d->>'kind' IS DISTINCT FROM 'FIXED'
     OR (d-ARRAY['kind','value']) IS DISTINCT FROM (c-ARRAY['kind','value'])
     OR coalesce(d->>'value','') !~ '^[0-9]{1,12}([.][0-9]{1,4})?$' OR (d->>'value')::numeric<=0
     OR (((a#>'{calculation,charges}')->idx)-'amount') IS DISTINCT FROM d
     OR ((a#>'{calculation,charges}')->idx->>'amount')::numeric IS DISTINCT FROM (d->>'value')::numeric
   THEN RAISE EXCEPTION 'Invalid extra charge'; END IF;
   delta:=delta+(d->>'value')::numeric-((b#>'{calculation,charges}')->idx->>'amount')::numeric;
  ELSIF (a#>'{calculation,charges}')->idx IS DISTINCT FROM (b#>'{calculation,charges}')->idx
  THEN RAISE EXCEPTION 'Unrelated charge changed'; END IF;
 END LOOP;
 IF jsonb_array_length(a#>'{calculation,charges}') IS DISTINCT FROM jsonb_array_length(b#>'{calculation,charges}')
   OR (a#>>'{calculation,totalKnown}')::numeric IS DISTINCT FROM (b#>>'{calculation,totalKnown}')::numeric+delta
   OR (a#>>'{calculation,extras}')::numeric IS DISTINCT FROM (b#>>'{calculation,extras}')::numeric+delta
 THEN RAISE EXCEPTION 'Amendment totals do not reconcile'; END IF;
 IF NEW.kind='APPROVE' THEN
  UPDATE "SalesOrder" SET snapshot=app.amended_order_snapshot(s.snapshot,a), version=version+1,"updatedAt"=clock_timestamp()
   WHERE "tenantId"=s."tenantId" AND id=s.id AND version=s.version;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order amendment failed'; END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app.apply_order_amendment() FROM PUBLIC;
CREATE TRIGGER apply_amendment AFTER INSERT ON "SalesOrderAmendment" FOR EACH ROW EXECUTE FUNCTION app.apply_order_amendment();

-- Re-evaluate the amended participants under the current verification policy.
CREATE FUNCTION app.verify_amended_applicants() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
 SET search_path=pg_catalog,public,app SET row_security=off AS $$
DECLARE proof jsonb; k text;
BEGIN
 -- Check the financial lock even if the approver cannot see the linked ledger.
 IF EXISTS(SELECT FROM public."OrderReceivable" WHERE "tenantId"=NEW."tenantId" AND "orderId"=NEW.id)
   OR EXISTS(SELECT FROM public."CustomerInvoice" WHERE "tenantId"=NEW."tenantId" AND "orderId"=NEW.id)
   OR EXISTS(SELECT FROM public."SalesOrderTaxAcceptance" WHERE "tenantId"=NEW."tenantId" AND "orderId"=NEW.id)
 THEN RAISE EXCEPTION 'Financial records prevent this amendment' USING ERRCODE='23514'; END IF;
 IF NEW.snapshot->'participants' IS NOT DISTINCT FROM OLD.snapshot->'participants' THEN RETURN NEW; END IF;
 PERFORM id FROM public."Tenant" WHERE id=NEW."tenantId" FOR UPDATE;
 FOREACH k IN ARRAY ARRAY['ORDER_CONFIRMATION','UNIT_ALLOCATION'] LOOP
  IF k='UNIT_ALLOCATION' AND NOT EXISTS(SELECT FROM public."UnitReservation" WHERE "tenantId"=NEW."tenantId" AND "orderId"=NEW.id AND status='ALLOCATED') THEN CONTINUE; END IF;
  proof:=app.verification_checkpoint_proof(NEW."tenantId",NEW.id,k);
  IF proof->>'mode'='OFF' THEN CONTINUE; END IF;
  IF app.verification_source_allowed(NEW."tenantId",'ORDER',NEW.id) IS DISTINCT FROM true OR
    (proof->>'mode'='REQUIRED' AND proof->'eligible'<>'true'::jsonb)
  THEN RAISE EXCEPTION 'Customer verification checkpoint: amendment requires verified participants' USING ERRCODE='23514'; END IF;
  INSERT INTO public."OrderVerificationAcceptance"("tenantId","orderId",checkpoint,"sourceId","sourceVersion","configurationVersion","actorUserId",proof)
   VALUES(NEW."tenantId",NEW.id,k,'amendment:'||NEW.id,NEW.version,(proof->>'configurationVersion')::integer,current_setting('app.actor_id'),proof);
 END LOOP;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app.verify_amended_applicants() FROM PUBLIC;
CREATE TRIGGER verify_amended_applicants AFTER UPDATE OF snapshot ON "SalesOrder" FOR EACH ROW EXECUTE FUNCTION app.verify_amended_applicants();
COMMIT;
