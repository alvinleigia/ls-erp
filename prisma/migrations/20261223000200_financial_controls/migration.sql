BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE "FinancialPeriodLock" (
 "tenantId" text NOT NULL REFERENCES "Tenant"(id) ON DELETE RESTRICT, version integer NOT NULL CHECK(version>0),
 through date NOT NULL, "requestKey" text NOT NULL, "actorId" text NOT NULL, "actorName" text NOT NULL,
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 1000),
 "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY ("tenantId",version), UNIQUE("tenantId","requestKey")
);
CREATE TABLE "PaymentControlEvent" (
 "tenantId" text NOT NULL, "orderId" text NOT NULL, "paymentId" text NOT NULL,
 "requestKey" text NOT NULL, "accountVersion" integer NOT NULL CHECK("accountVersion">0),
 kind text NOT NULL CHECK(kind IN ('NOTE','RECONCILE','UNRECONCILE')),
 value text NOT NULL CHECK(length(value)<=2000),
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 1000),
 "actorId" text NOT NULL, "actorName" text NOT NULL, "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY ("tenantId","requestKey"), UNIQUE("tenantId","orderId","accountVersion"),
 FOREIGN KEY ("tenantId","orderId","paymentId") REFERENCES "OrderReceipt"("tenantId","orderId",id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 CHECK (kind<>'RECONCILE' OR length(btrim(value)) BETWEEN 1 AND 120),
 CHECK (kind<>'UNRECONCILE' OR value='')
);
CREATE INDEX "PaymentControlEvent_tenantId_paymentId_accountVersion_idx" ON "PaymentControlEvent"("tenantId","paymentId","accountVersion");
CREATE POLICY office_source ON "PaymentControlEvent" AS RESTRICTIVE
 USING(app.record_office_allowed("tenantId",'salesOrders',"orderId",nullif(current_setting('app.actor_id',true),'')));
CREATE POLICY record_sharing_read ON "PaymentControlEvent" AS RESTRICTIVE FOR SELECT
 USING(app.record_sharing_allowed("tenantId",'salesOrders',"orderId",coalesce(current_setting('app.actor_id',true),''),'READ'));
CREATE POLICY record_sharing_insert ON "PaymentControlEvent" AS RESTRICTIVE FOR INSERT
 WITH CHECK(app.record_sharing_allowed("tenantId",'salesOrders',"orderId",coalesce(current_setting('app.actor_id',true),''),'EDIT'));
DO $$ DECLARE t text; u text; BEGIN
 FOREACH t IN ARRAY ARRAY['FinancialPeriodLock','PaymentControlEvent'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY tenant_isolation ON %I USING(app.tenant_match("tenantId")) WITH CHECK(app.tenant_match("tenantId"))',t);
  EXECUTE format('CREATE TRIGGER immutable_control BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION app.preserve_sales_order_event()',t);
  EXECUTE format('REVOKE ALL ON %I FROM PUBLIC',t);
  FOREACH u IN ARRAY ARRAY['anon','authenticated','service_role','prisma_app','crm_test_runtime'] LOOP
   IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=u) THEN
    EXECUTE format('REVOKE ALL ON %I FROM %I',t,u);
    IF u IN ('prisma_app','crm_test_runtime') THEN
     EXECUTE format('GRANT SELECT, INSERT ON %I TO %I',t,u);
    END IF;
   END IF;
  END LOOP;
 END LOOP;
END $$;
COMMIT;
