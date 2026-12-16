BEGIN;
SET LOCAL lock_timeout='5s';
-- Positions 0..59 stay reserved for opening lines and confirmed extras.
ALTER TABLE "OrderReceivableLine" DROP CONSTRAINT "OrderReceivableLine_position_check",
  ADD CONSTRAINT receivable_position CHECK (position>=0) NOT VALID;
CREATE TABLE "OrderScheduleRevision" (
 "tenantId" text NOT NULL, id text NOT NULL, "orderId" text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('PROPOSE','APPROVE','REJECT','WITHDRAW','HISTORICAL')),
 "proposalId" text, "accountVersion" integer NOT NULL CHECK("accountVersion">0),
 "requestKey" text NOT NULL, "requestHash" text NOT NULL, reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 1000),
 details jsonb NOT NULL, "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "createdBy" text NOT NULL, "actorName" text NOT NULL,
 PRIMARY KEY ("tenantId",id), UNIQUE ("tenantId","requestKey"), UNIQUE ("tenantId","proposalId"),
 CHECK (("proposalId" IS NULL)=(kind IN ('HISTORICAL','PROPOSE'))),
 FOREIGN KEY ("tenantId","orderId") REFERENCES "OrderReceivable"("tenantId","orderId") ON DELETE RESTRICT ON UPDATE CASCADE,
 FOREIGN KEY ("tenantId","proposalId") REFERENCES "OrderScheduleRevision"("tenantId",id)
);
CREATE INDEX "OrderScheduleRevision_tenantId_orderId_createdAt_idx" ON "OrderScheduleRevision" ("tenantId","orderId","createdAt");
CREATE UNIQUE INDEX schedule_activation ON "OrderScheduleRevision" ("tenantId","orderId","accountVersion")
 WHERE kind IN ('APPROVE','HISTORICAL');
ALTER TABLE "OrderScheduleRevision" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderScheduleRevision" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "OrderScheduleRevision" FOR ALL USING(app.tenant_match("tenantId")) WITH CHECK(app.tenant_match("tenantId"));
CREATE POLICY office_source ON "OrderScheduleRevision" AS RESTRICTIVE FOR ALL
 USING(app.record_office_allowed("tenantId",'salesOrders',"orderId",nullif(current_setting('app.actor_id',true),'')));
CREATE POLICY record_sharing_read ON "OrderScheduleRevision" AS RESTRICTIVE FOR SELECT
 USING(app.record_sharing_allowed("tenantId",'salesOrders',"orderId",coalesce(current_setting('app.actor_id',true),''),'READ'));
CREATE POLICY record_sharing_insert ON "OrderScheduleRevision" AS RESTRICTIVE FOR INSERT
 WITH CHECK(app.record_sharing_allowed("tenantId",'salesOrders',"orderId",coalesce(current_setting('app.actor_id',true),''),'EDIT'));
DO $$ DECLARE g record; BEGIN
 FOR g IN SELECT DISTINCT grantee,privilege_type FROM information_schema.role_table_grants
  WHERE table_schema='public' AND table_name='OrderReceivableCharge' AND grantee<>current_user
   AND privilege_type IN ('SELECT','INSERT') LOOP
  EXECUTE format('GRANT %s ON "OrderScheduleRevision" TO %I',g.privilege_type,g.grantee);
 END LOOP;
END $$;
CREATE TRIGGER immutable_schedule_revision BEFORE UPDATE OR DELETE ON "OrderScheduleRevision"
 FOR EACH ROW EXECUTE FUNCTION app.immutable_receivable_record();
CREATE TRIGGER lock_schedule_revision BEFORE INSERT ON "OrderScheduleRevision"
 FOR EACH ROW EXECUTE FUNCTION app.lock_receivable_write();


-- A transferred balance can never be collected twice. Keep even zero rows here
-- for native overpayment checks. Consumers hide fully transferred rows.
CREATE VIEW public."EffectiveReceivableLine" WITH (security_invoker=true) AS
 SELECT l."tenantId", l."orderId", l.id, l.position, l.label, l.category, l."dueOn",
 l.amount AS "originalAmount", l.amount-coalesce(m.moved,0) AS amount,
 m.condition
 FROM public."OrderReceivableLine" l
 LEFT JOIN LATERAL (
   SELECT sum((s->>'amount')::numeric) FILTER (WHERE s->>'side'='OUT') moved,
          max(s->>'condition') FILTER (WHERE s->>'side'='IN') AS condition
   FROM public."OrderScheduleRevision" r
   CROSS JOIN LATERAL jsonb_array_elements(r.details->'entries') s
   WHERE r."tenantId"=l."tenantId" AND r."orderId"=l."orderId"
     AND r.kind IN ('APPROVE','HISTORICAL') AND s->>'id'=l.id
 ) m ON true;
DO $$ DECLARE g record; BEGIN
 FOR g IN SELECT DISTINCT grantee FROM information_schema.role_table_grants
  WHERE table_schema='public' AND table_name='OrderReceivableLine' AND grantee<>current_user AND privilege_type='SELECT' LOOP
  EXECUTE format('GRANT SELECT ON public."EffectiveReceivableLine" TO %I',g.grantee);
 END LOOP;
END $$;

CREATE FUNCTION app.guard_schedule_revision() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE proposal "OrderScheduleRevision"; current_version int; digits int; e jsonb;
        source_total numeric:=0; target_total numeric:=0; remaining numeric; next_position int;
BEGIN
 SELECT a.version,length(split_part(o.snapshot->'calculation'->>'totalKnown','.',2))
 INTO current_version,digits FROM "OrderReceivable" a JOIN "SalesOrder" o
 ON o."tenantId"=a."tenantId" AND o.id=a."orderId"
 WHERE a."tenantId"=NEW."tenantId" AND a."orderId"=NEW."orderId";
 IF NEW."proposalId" IS NOT NULL THEN
  SELECT * INTO proposal FROM "OrderScheduleRevision" WHERE "tenantId"=NEW."tenantId" AND "orderId"=NEW."orderId" AND id=NEW."proposalId" AND kind='PROPOSE';
  IF proposal.id IS NULL OR (NEW.kind='WITHDRAW' AND proposal."createdBy"<>NEW."createdBy") THEN RAISE EXCEPTION 'Invalid proposal'; END IF;
  IF NEW.kind IN ('REJECT','WITHDRAW') THEN RETURN NEW; END IF;
  IF NEW.details IS DISTINCT FROM proposal.details OR current_version<>proposal."accountVersion"
    OR (coalesce((proposal.details->>'separateApproval')::boolean,true) AND NEW."createdBy"=proposal."createdBy")
    THEN RAISE EXCEPTION 'Stale or unauthorised proposal'; END IF;
 END IF;
 IF NEW."accountVersion" IS DISTINCT FROM current_version + (CASE WHEN NEW.kind='PROPOSE' THEN 0 ELSE 1 END)
    OR (NEW.kind='HISTORICAL' AND current_version<>1)
    OR coalesce(jsonb_array_length(NEW.details->'entries'),0) NOT BETWEEN 2 AND 60
    OR length(btrim(coalesce(NEW.details->>'evidence','')))=0
    OR EXISTS (SELECT 1 FROM "CustomerInvoice" WHERE "tenantId"=NEW."tenantId" AND "orderId"=NEW."orderId" AND status IN ('POSTED','DRAFT'))
    THEN RAISE EXCEPTION 'Cannot revise this schedule'; END IF;
 IF EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.details->'entries') x GROUP BY x->>'id' HAVING count(*)>1)
   THEN RAISE EXCEPTION 'Duplicate instalment'; END IF;
 SELECT greatest(60,coalesce(max(position)+1,60)) INTO next_position FROM "OrderReceivableLine"
  WHERE "tenantId"=NEW."tenantId" AND "orderId"=NEW."orderId";
 FOR e IN SELECT * FROM jsonb_array_elements(NEW.details->'entries') LOOP
  IF coalesce((e->>'amount')::numeric,0)<=0 OR round((e->>'amount')::numeric,digits)<>(e->>'amount')::numeric
    THEN RAISE EXCEPTION 'Invalid revision amount'; END IF;
  IF e->>'side'='OUT' THEN
   SELECT l.amount-coalesce((SELECT sum(a.amount) FROM "OrderReceiptAllocation" a JOIN "OrderReceipt" p
    ON p."tenantId"=a."tenantId" AND p.id=a."paymentId" WHERE a."tenantId"=l."tenantId" AND a."lineId"=l.id AND p.status='POSTED'),0)
    INTO remaining FROM public."EffectiveReceivableLine" l WHERE l."tenantId"=NEW."tenantId" AND l."orderId"=NEW."orderId"
     AND l.id=e->>'id' AND l.category='CONSIDERATION';
   IF remaining IS DISTINCT FROM (e->>'amount')::numeric THEN RAISE EXCEPTION 'Only outstanding consideration can transfer'; END IF;
   source_total:=source_total+remaining;
  ELSIF e->>'side'='IN' THEN
   IF NEW.kind<>'PROPOSE' THEN
    INSERT INTO public."OrderReceivableLine" ("tenantId","orderId",id,position,label,category,amount,"dueOn")
    VALUES (NEW."tenantId",NEW."orderId",e->>'id',next_position,e->>'label','CONSIDERATION',(e->>'amount')::numeric,(e->>'dueOn')::date);
    next_position:=next_position+1;
   END IF;
   target_total:=target_total+(e->>'amount')::numeric;
  ELSE RAISE EXCEPTION 'Unknown schedule entry'; END IF;
 END LOOP;
 IF source_total<>target_total OR source_total<=0 THEN RAISE EXCEPTION 'Schedule must balance'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app.guard_schedule_revision() FROM PUBLIC;
CREATE TRIGGER validate_revision BEFORE INSERT ON "OrderScheduleRevision" FOR EACH ROW EXECUTE FUNCTION app.guard_schedule_revision();
CREATE CONSTRAINT TRIGGER advance_revision AFTER INSERT ON "OrderScheduleRevision" DEFERRABLE INITIALLY DEFERRED
 FOR EACH ROW WHEN (NEW.kind IN ('APPROVE','HISTORICAL')) EXECUTE FUNCTION app.check_receivable_charge_version();

CREATE OR REPLACE FUNCTION app.check_receivable_totals() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE expected NUMERIC; actual NUMERIC;
BEGIN
  SELECT total INTO expected FROM "OrderReceivable" WHERE "tenantId"=NEW."tenantId" AND "orderId"=NEW."orderId";
  SELECT coalesce(sum(amount),0) INTO actual FROM "EffectiveReceivableLine" WHERE "tenantId"=NEW."tenantId" AND "orderId"=NEW."orderId";
  IF expected IS DISTINCT FROM actual THEN RAISE EXCEPTION 'Receivable lines must reconcile to the saved order total'; END IF;
  IF EXISTS (SELECT 1 FROM "OrderReceipt" p WHERE p."tenantId"=NEW."tenantId" AND p."orderId"=NEW."orderId" AND (
    p.amount<>(SELECT coalesce(sum(a.amount),0) FROM "OrderReceiptAllocation" a WHERE a."tenantId"=p."tenantId" AND a."paymentId"=p.id)
    OR (p.status='REVERSED')<>EXISTS(SELECT 1 FROM "OrderReceiptReversal" r WHERE r."tenantId"=p."tenantId" AND r."paymentId"=p.id)
  )) THEN RAISE EXCEPTION 'Payment allocations or reversal do not reconcile'; END IF;
  IF EXISTS (SELECT 1 FROM "EffectiveReceivableLine" l WHERE l."tenantId"=NEW."tenantId" AND l."orderId"=NEW."orderId"
    AND l.amount<(SELECT coalesce(sum(a.amount),0) FROM "OrderReceiptAllocation" a JOIN "OrderReceipt" p ON p."tenantId"=a."tenantId" AND p.id=a."paymentId"
      WHERE a."tenantId"=l."tenantId" AND a."lineId"=l.id AND p.status='POSTED')) THEN RAISE EXCEPTION 'A receivable cannot be overpaid'; END IF;
  IF EXISTS (SELECT 1 FROM "OrderReceiptReversal" r JOIN "OrderReceipt" p ON p."tenantId"=r."tenantId" AND p.id=r."paymentId"
    WHERE r."tenantId"=NEW."tenantId" AND r."orderId"=NEW."orderId" AND r."effectiveOn"<p."receivedOn") THEN RAISE EXCEPTION 'Reversal cannot predate payment'; END IF;
  RETURN NULL;
END; $$;

CREATE OR REPLACE FUNCTION app.guard_receivable_date() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE previous_date date; original_date date; remaining numeric;
BEGIN
 SELECT l."dueOn", l.amount-coalesce((
   SELECT sum(a.amount) FROM "OrderReceiptAllocation" a JOIN "OrderReceipt" p
   ON p."tenantId"=a."tenantId" AND p."orderId"=a."orderId" AND p.id=a."paymentId"
   WHERE a."tenantId"=l."tenantId" AND a."orderId"=l."orderId" AND a."lineId"=l.id AND p.status='POSTED'
 ),0) INTO original_date,remaining FROM "EffectiveReceivableLine" l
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

CREATE OR REPLACE FUNCTION app.receipt_document_balance_evidence() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,public,app SET row_security=off AS $$
DECLARE payment public."OrderReceipt"%ROWTYPE; account public."OrderReceivable"%ROWTYPE;
 received numeric; expected jsonb; evidence jsonb:=NEW.snapshot->'evidence';
BEGIN
 PERFORM id FROM public."SalesOrder" WHERE "tenantId"=NEW."tenantId" AND id=NEW."orderId" FOR UPDATE;
 SELECT * INTO payment FROM public."OrderReceipt" WHERE "tenantId"=NEW."tenantId" AND id=NEW."paymentId";
 SELECT * INTO account FROM public."OrderReceivable" WHERE "tenantId"=NEW."tenantId" AND "orderId"=NEW."orderId";
 IF payment.id IS NULL OR account."orderId" IS NULL THEN RAISE EXCEPTION 'Receipt financial source is unavailable' USING ERRCODE='23514'; END IF;
 IF jsonb_typeof(evidence->'financial') IS DISTINCT FROM 'object' THEN
  RAISE EXCEPTION 'Prepare receipt balance evidence' USING ERRCODE='23514';
 END IF;
 SELECT coalesce(sum(a.amount),0) INTO received FROM public."OrderReceiptAllocation" a
 JOIN public."OrderReceipt" p ON p."tenantId"=a."tenantId" AND p.id=a."paymentId"
 WHERE a."tenantId"=NEW."tenantId" AND a."orderId"=NEW."orderId" AND p.status='POSTED';
 IF evidence->>'bankName' IS DISTINCT FROM payment."bankName" OR evidence->>'transferType' IS DISTINCT FROM payment."transferType"
  OR (evidence->'financial'->>'version')::integer IS DISTINCT FROM account.version
  OR (evidence->'financial'->>'total')::numeric IS DISTINCT FROM account.total
  OR (evidence->'financial'->>'received')::numeric IS DISTINCT FROM received
  OR (evidence->'financial'->>'outstanding')::numeric IS DISTINCT FROM account.total-received
 THEN RAISE EXCEPTION 'Receipt balance evidence changed; review a fresh preview' USING ERRCODE='23514'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('lineId',l.id,'label',l.label,'amount',a.amount::numeric::text,
   'scheduled',l.amount::numeric::text,'paid',paid.amount::numeric::text,'outstanding',(l.amount-paid.amount)::numeric::text) ORDER BY l.position),'[]'::jsonb)
 INTO expected FROM public."OrderReceiptAllocation" a
 JOIN public."EffectiveReceivableLine" l ON l."tenantId"=a."tenantId" AND l.id=a."lineId"
 CROSS JOIN LATERAL (SELECT coalesce(sum(x.amount),0) amount FROM public."OrderReceiptAllocation" x
   JOIN public."OrderReceipt" p ON p."tenantId"=x."tenantId" AND p.id=x."paymentId"
   WHERE x."tenantId"=l."tenantId" AND x."orderId"=NEW."orderId" AND x."lineId"=l.id AND p.status='POSTED') paid
 WHERE a."tenantId"=NEW."tenantId" AND a."paymentId"=NEW."paymentId";
 -- Compare numeric JSON values, independent of decimal scale/text formatting.
 IF (SELECT coalesce(jsonb_agg(jsonb_build_object('lineId',x->>'lineId','label',x->>'label','amount',(x->>'amount')::numeric,
    'scheduled',(x->>'scheduled')::numeric,'paid',(x->>'paid')::numeric,'outstanding',(x->>'outstanding')::numeric) ORDER BY ord),'[]'::jsonb)
    FROM jsonb_array_elements(evidence->'allocations') WITH ORDINALITY e(x,ord))
 IS DISTINCT FROM
   (SELECT coalesce(jsonb_agg(jsonb_build_object('lineId',x->>'lineId','label',x->>'label','amount',(x->>'amount')::numeric,
    'scheduled',(x->>'scheduled')::numeric,'paid',(x->>'paid')::numeric,'outstanding',(x->>'outstanding')::numeric) ORDER BY ord),'[]'::jsonb)
    FROM jsonb_array_elements(expected) WITH ORDINALITY e(x,ord))
 THEN RAISE EXCEPTION 'Receipt allocations must retain their exact balance evidence' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION app.invoice_billing_capacity(t text,k text,skip text DEFAULT '') RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public,app SET row_security=off AS $$
DECLARE s public."SalesOrder"%ROWTYPE;basis jsonb;lines jsonb;milestones jsonb;posted numeric;reserved numeric;credited numeric;total numeric;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM app.document_source_issuer(t,k)) THEN RAISE EXCEPTION 'Billing: Source order unavailable' USING ERRCODE='P0001';END IF;
 SELECT * INTO s FROM public."SalesOrder" WHERE "tenantId"=t AND id=k;
 basis:=app.invoice_billing_order_basis(t,k);total:=(s.snapshot->'calculation'->>'totalKnown')::numeric;
 SELECT coalesce(sum((billing->>'amount')::numeric) FILTER(WHERE status='POSTED'),0),coalesce(sum((billing->>'amount')::numeric) FILTER(WHERE status='DRAFT'),0),coalesce(sum((billing->>'amount')::numeric) FILTER(WHERE status='CREDITED'),0)
 INTO posted,reserved,credited FROM public."CustomerInvoice" WHERE "tenantId"=t AND "orderId"=k AND id<>skip;
 SELECT jsonb_agg(b||jsonb_build_object('amount',((b->>'amount')::numeric-coalesce(u.amount,0))::text,'quantity',((b->>'quantity')::numeric-coalesce(u.quantity,0))::text) ORDER BY (b->>'lineIndex')::integer) INTO lines
 FROM jsonb_array_elements(basis) b LEFT JOIN LATERAL (
 SELECT sum((a->>'amount')::numeric) amount,sum((a->>'quantity')::numeric) quantity FROM public."CustomerInvoice" i CROSS JOIN LATERAL jsonb_array_elements(i.billing->'allocations') a
 WHERE i."tenantId"=t AND i."orderId"=k AND i.id<>skip AND i.status IN ('DRAFT','POSTED') AND a->>'lineIndex'=b->>'lineIndex') u ON true;
 SELECT coalesce(jsonb_agg(jsonb_build_object('position',p.position,'label',p.label,'amount',p.amount::text,'remaining',greatest(0,p.amount-coalesce(u.amount,0))::text) ORDER BY p.position),'[]'::jsonb) INTO milestones
 FROM public."EffectiveReceivableLine" p LEFT JOIN LATERAL (
 SELECT sum((i.billing->>'amount')::numeric) amount FROM public."CustomerInvoice" i WHERE i."tenantId"=t AND i."orderId"=k AND i.id<>skip AND i.status IN ('DRAFT','POSTED') AND i.billing->'request'->>'mode'='MILESTONE' AND (i.billing->'request'->>'position')::integer=p.position) u ON true
 WHERE p."tenantId"=t AND p."orderId"=k AND p.amount>0;
 RETURN jsonb_build_object('taxAware',EXISTS(SELECT 1 FROM public."SalesOrderTaxAcceptance" WHERE "tenantId"=t AND "orderId"=k),'currency',s.currency,'customer',s.snapshot->'customer'->>'name','orderReference',s.reference,'contractTotal',total::text,'posted',posted::text,'credited',credited::text,'reserved',reserved::text,'unbilled',(total-posted)::text,'available',(total-posted-reserved)::text,'lines',coalesce(lines,'[]'::jsonb),'milestones',milestones);
END $$;
COMMIT;
