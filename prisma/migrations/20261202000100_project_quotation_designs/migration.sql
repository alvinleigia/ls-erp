BEGIN;
CREATE TABLE "RealEstateQuotationTemplate" (
 "tenantId" text NOT NULL,"companyId" text NOT NULL,"projectId" text NOT NULL,
 "providerKey" text NOT NULL DEFAULT 'quotation' CHECK("providerKey"='quotation'),
 version integer NOT NULL CHECK(version>0),content jsonb NOT NULL CHECK(jsonb_typeof(content)='object' AND octet_length(content::text)<=131072),
 "createdBy" text NOT NULL,"createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY("tenantId","companyId","projectId","providerKey",version),
 FOREIGN KEY("tenantId","projectId") REFERENCES "RealEstateProject"("tenantId",id) ON DELETE RESTRICT ON UPDATE CASCADE,
 FOREIGN KEY("tenantId","companyId") REFERENCES "BusinessCompany"("tenantId",id) ON DELETE RESTRICT ON UPDATE CASCADE
);
ALTER TABLE "RealEstateQuotationTemplate" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RealEstateQuotationTemplate" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "RealEstateQuotationTemplate" FOR ALL USING(app.tenant_match("tenantId")) WITH CHECK(app.tenant_match("tenantId"));
CREATE POLICY project_source ON "RealEstateQuotationTemplate" AS RESTRICTIVE FOR ALL USING(EXISTS(SELECT 1 FROM "RealEstateProject" p WHERE p."tenantId"="RealEstateQuotationTemplate"."tenantId" AND p.id="RealEstateQuotationTemplate"."projectId"));
CREATE POLICY template_admin_insert ON "RealEstateQuotationTemplate" AS RESTRICTIVE FOR INSERT WITH CHECK(current_setting('app.rls_bypass',true)='on' OR EXISTS(SELECT 1 FROM "User" WHERE "tenantId"="RealEstateQuotationTemplate"."tenantId" AND id=current_setting('app.actor_id',true) AND role='ADMIN' AND status='ACTIVE'));
CREATE TRIGGER template_immutable BEFORE UPDATE OR DELETE ON "RealEstateQuotationTemplate" FOR EACH ROW EXECUTE FUNCTION app.preserve_sales_order_event();
CREATE FUNCTION app.project_quotation_template_version() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
DECLARE previous integer;
BEGIN
 PERFORM 1 FROM "BusinessCompany" WHERE "tenantId"=NEW."tenantId" AND id=NEW."companyId" AND NOT archived FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Choose an active issuing company' USING ERRCODE='23514'; END IF;
 PERFORM 1 FROM "RealEstateProject" p JOIN "BusinessOffice" o ON o."tenantId"=p."tenantId" AND o.id=p."officeId"
 WHERE p."tenantId"=NEW."tenantId" AND p.id=NEW."projectId" AND o."companyId"=NEW."companyId" AND NOT p.archived AND NOT o.archived
 AND NOT EXISTS(SELECT 1 FROM "RealEstateProjectAncestor" l JOIN "RealEstateProject" a ON a."tenantId"=l."tenantId" AND a.id=l."ancestorId" WHERE l."tenantId"=p."tenantId" AND l."descendantId"=p.id AND a.archived) FOR UPDATE OF p;
 IF NOT FOUND THEN RAISE EXCEPTION 'Choose an active project in the issuing company' USING ERRCODE='23514'; END IF;
 SELECT coalesce(max(version),0) INTO previous FROM "RealEstateQuotationTemplate" WHERE "tenantId"=NEW."tenantId" AND "companyId"=NEW."companyId" AND "projectId"=NEW."projectId" AND "providerKey"=NEW."providerKey";
 IF NEW.version<>previous+1 THEN RAISE EXCEPTION 'Template publication requires the next version' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app.project_quotation_template_version() FROM PUBLIC;
CREATE TRIGGER template_version BEFORE INSERT ON "RealEstateQuotationTemplate" FOR EACH ROW EXECUTE FUNCTION app.project_quotation_template_version();

CREATE OR REPLACE FUNCTION app.document_template_companies(t text)
RETURNS TABLE(id text,name text,archived boolean) LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog,public SET row_security=off AS $$
 SELECT c.id,c.name,c.archived FROM public."BusinessCompany" c
 WHERE c."tenantId"=t AND (current_setting('app.rls_bypass',true)='on' OR (
  t=nullif(current_setting('app.tenant_id',true),'') AND EXISTS(
   SELECT 1 FROM public."User" u JOIN public."Tenant" n ON n.id=u."tenantId"
   WHERE u."tenantId"=t AND u.id=nullif(current_setting('app.actor_id',true),'')
    AND u.status='ACTIVE' AND u.role IN ('ADMIN','MANAGER','STAFF') AND n.status='ACTIVE'
    AND (u.role='ADMIN' OR EXISTS(SELECT 1 FROM public."BusinessDocumentTemplate" d WHERE d."tenantId"=t AND d."companyId"=c.id)
     OR EXISTS(SELECT 1 FROM public."RealEstateQuotationTemplate" d WHERE d."tenantId"=t AND d."companyId"=c.id)))))
$$;

-- A published design is source evidence, not permission to browse projects.
CREATE FUNCTION app.quotation_project_design(t text,k text)
RETURNS TABLE("projectId" text,name text,version integer,content jsonb) LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog,public,app SET row_security=off AS $$
 SELECT a.id,a.name,d.version,d.content
 FROM "CrmOpportunity" p JOIN "BusinessOffice" o ON o."tenantId"=p."tenantId" AND o.id=p."officeId"
 JOIN "RealEstateOpportunityContext" c ON c."tenantId"=p."tenantId" AND c."opportunityId"=p.id
 JOIN "RealEstateProjectAncestor" l ON l."tenantId"=c."tenantId" AND l."descendantId"=coalesce(c."subprojectId",c."projectId")
 JOIN "RealEstateProject" a ON a."tenantId"=l."tenantId" AND a.id=l."ancestorId"
 JOIN "BusinessOffice" ao ON ao."tenantId"=a."tenantId" AND ao.id=a."officeId" AND ao."companyId"=o."companyId"
 JOIN LATERAL(SELECT x.version,x.content FROM "RealEstateQuotationTemplate" x WHERE x."tenantId"=p."tenantId" AND x."companyId"=o."companyId" AND x."projectId"=a.id AND x."providerKey"='quotation' ORDER BY x.version DESC LIMIT 1) d ON true
 WHERE p."tenantId"=t AND p.id=k AND d.content->>'enabled'='true' AND NOT a.archived AND NOT ao.archived
 AND NOT EXISTS(SELECT 1 FROM "RealEstateProjectAncestor" al JOIN "RealEstateProject" ar ON ar."tenantId"=al."tenantId" AND ar.id=al."ancestorId" WHERE al."tenantId"=l."tenantId" AND al."descendantId"=l."descendantId" AND ar.archived)
 AND 3=(SELECT count(*) FROM "TenantModule" m WHERE m."tenantId"=t AND m.key IN ('crm','realEstate','salesDocuments') AND m.allowed AND m.enabled)
 AND (current_setting('app.rls_bypass',true)='on' OR (
  t=nullif(current_setting('app.tenant_id',true),'') AND EXISTS(SELECT 1 FROM "User" u JOIN "Tenant" n ON n.id=u."tenantId" WHERE u."tenantId"=t AND u.id=nullif(current_setting('app.actor_id',true),'') AND u.status='ACTIVE' AND n.status='ACTIVE')
  AND app.record_office_allowed(t,'opportunities',k,nullif(current_setting('app.actor_id',true),''))
  AND app.record_sharing_allowed(t,'opportunities',k,coalesce(current_setting('app.actor_id',true),''),'READ')))
 ORDER BY l.distance LIMIT 1
$$;
REVOKE ALL ON FUNCTION app.quotation_project_design(text,text) FROM PUBLIC;
DO $$ DECLARE who text; BEGIN
 FOR who IN SELECT DISTINCT grantee FROM information_schema.role_table_grants WHERE table_schema='public' AND table_name='BusinessDocumentTemplate' AND privilege_type='SELECT' AND grantee<>current_user LOOP
  EXECUTE format('GRANT SELECT,INSERT ON "RealEstateQuotationTemplate" TO %I',who);
  EXECUTE format('GRANT EXECUTE ON FUNCTION app.quotation_project_design(text,text) TO %I',who);
 END LOOP;
END $$;
COMMIT;
