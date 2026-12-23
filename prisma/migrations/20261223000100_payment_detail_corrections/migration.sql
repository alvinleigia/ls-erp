BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE "OrderPaymentCorrection" (
 "tenantId" text NOT NULL, id text NOT NULL, "orderId" text NOT NULL, "paymentId" text NOT NULL,
 "requestKey" text NOT NULL, kind text NOT NULL CHECK (kind IN ('REQUEST','APPLY','APPROVE','REJECT','WITHDRAW')),
 "proposalId" text, "replacementId" text, details jsonb NOT NULL CHECK(jsonb_typeof(details)='object'),
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 2000),
 "documentCount" integer NOT NULL CHECK ("documentCount">=0),
 "accountVersion" integer NOT NULL CHECK ("accountVersion">0),
 "actorId" text NOT NULL, "actorName" text NOT NULL, "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY ("tenantId",id), UNIQUE ("tenantId","requestKey"), UNIQUE ("tenantId","proposalId"), UNIQUE ("tenantId","replacementId"),
 FOREIGN KEY ("tenantId","orderId","paymentId") REFERENCES "OrderReceipt"("tenantId","orderId",id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 FOREIGN KEY ("tenantId","orderId","replacementId") REFERENCES "OrderReceipt"("tenantId","orderId",id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 FOREIGN KEY ("tenantId","proposalId") REFERENCES "OrderPaymentCorrection"("tenantId",id),
 CHECK (("proposalId" IS NOT NULL)=(kind IN ('APPROVE','REJECT','WITHDRAW'))),
 CHECK (("replacementId" IS NOT NULL)=(kind IN ('APPROVE','APPLY'))),
 CHECK ("replacementId"<>"paymentId"),
 CHECK (kind<>'APPLY' OR "documentCount"=0)
);
CREATE INDEX "OrderPaymentCorrection_payment_version_idx"
 ON "OrderPaymentCorrection"("tenantId","orderId","paymentId","accountVersion");
ALTER TABLE "OrderPaymentCorrection" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderPaymentCorrection" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "OrderPaymentCorrection" USING(app.tenant_match("tenantId")) WITH CHECK(app.tenant_match("tenantId"));
CREATE POLICY office_source ON "OrderPaymentCorrection" AS RESTRICTIVE
 USING(app.record_office_allowed("tenantId",'salesOrders',"orderId",nullif(current_setting('app.actor_id',true),'')));
CREATE POLICY record_sharing_read ON "OrderPaymentCorrection" AS RESTRICTIVE FOR SELECT
 USING(app.record_sharing_allowed("tenantId",'salesOrders',"orderId",coalesce(current_setting('app.actor_id',true),''),'READ'));
CREATE POLICY record_sharing_insert ON "OrderPaymentCorrection" AS RESTRICTIVE FOR INSERT
 WITH CHECK(app.record_sharing_allowed("tenantId",'salesOrders',"orderId",coalesce(current_setting('app.actor_id',true),''),'EDIT'));
-- Hosted defaults can grant writes to newly created public tables.
-- Limit this event log to the app's read and append operations.
REVOKE ALL ON "OrderPaymentCorrection" FROM PUBLIC;
DO $$ DECLARE u text; BEGIN
 FOREACH u IN ARRAY ARRAY['anon','authenticated','service_role','prisma_app','crm_test_runtime'] LOOP
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=u) THEN
   EXECUTE format('REVOKE ALL ON "OrderPaymentCorrection" FROM %I',u);
   IF u IN ('prisma_app','crm_test_runtime') THEN
    EXECUTE format('GRANT SELECT, INSERT ON "OrderPaymentCorrection" TO %I',u);
   END IF;
  END IF;
 END LOOP;
END $$;
CREATE TRIGGER immutable_payment_correction BEFORE UPDATE OR DELETE ON "OrderPaymentCorrection"
 FOR EACH ROW EXECUTE FUNCTION app.preserve_sales_order_event();
COMMIT;
