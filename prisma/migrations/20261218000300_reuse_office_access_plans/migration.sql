BEGIN;
SET LOCAL lock_timeout = '5s';

-- Only replace the reviewed predicates from sales_office_ownership. Do not
-- overwrite a locally changed access policy. CRLF and LF are equivalent here.
DO $guard$
BEGIN
  IF (SELECT count(*) FROM pg_catalog.pg_proc p
      JOIN pg_catalog.pg_language l ON p.prolang = l.oid
      JOIN (VALUES
        ('app.office_membership_exists(text,text,text)'::regprocedure,
         '9b30db2ba2591bfbe18023669b44e840', 'search_path=pg_catalog, public'),
        ('app.business_office_access(text,text,text)'::regprocedure,
         'c29448d75a15288b4ebdf9b71980edb0', 'search_path=pg_catalog, public, app')
      ) expected(id, source_hash, path_setting) ON expected.id = p.oid
      WHERE l.lanname = 'sql' AND p.prosecdef AND p.provolatile = 's'
        AND NOT p.proisstrict AND NOT p.proleakproof AND p.proparallel = 'u'
        AND p.proconfig = ARRAY[expected.path_setting, 'row_security=off']
        AND md5(replace(p.prosrc, chr(13), '')) = expected.source_hash) <> 2 THEN
    RAISE EXCEPTION 'Unexpected office access definition. Review before applying the plan change.';
  END IF;
END;
$guard$;

-- PL/pgSQL prepares these expressions once per connection. Only the query
-- plans are reusable. Tenant, actor and grant data are read on every call.
-- CREATE OR REPLACE preserves function identities, owners and execute grants.
CREATE OR REPLACE FUNCTION app.office_membership_exists(t text,o text,target_user text) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public SET row_security=off AS $$
BEGIN
 RETURN EXISTS(SELECT 1 FROM public."User" target JOIN public."Tenant" tenant ON tenant.id=target."tenantId"
 JOIN public."BusinessOffice" office ON office."tenantId"=tenant.id AND office.id=o
 JOIN public."BusinessCompany" company ON company."tenantId"=tenant.id AND company.id=office."companyId"
 WHERE tenant.id=t AND tenant.status='ACTIVE' AND target.id=target_user AND target.status='ACTIVE' AND (
  target.role='ADMIN' OR EXISTS(SELECT 1 FROM public."BusinessOfficeGrant" g WHERE g."tenantId"=t AND g."userId"=target.id AND g."officeId"=o)
  OR EXISTS(WITH RECURSIVE ancestors AS (SELECT company.id,company."parentId" UNION SELECT p.id,p."parentId" FROM public."BusinessCompany" p JOIN ancestors a ON p.id=a."parentId" WHERE p."tenantId"=t)
   SELECT 1 FROM ancestors a JOIN public."BusinessCompanyGrant" g ON g."companyId"=a.id WHERE g."tenantId"=t AND g."userId"=target.id AND (g."includeSubsidiaries" OR a.id=company.id))
 ));
END;
$$;

CREATE OR REPLACE FUNCTION app.business_office_access(t text,o text,target_user text) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public,app SET row_security=off AS $$
BEGIN
 RETURN t=nullif(current_setting('app.tenant_id',true),'') AND EXISTS(SELECT 1 FROM public."User" caller JOIN public."Tenant" tenant ON tenant.id=caller."tenantId"
  WHERE caller.id=nullif(current_setting('app.actor_id',true),'') AND caller."tenantId"=t AND caller.status='ACTIVE' AND tenant.status='ACTIVE' AND (caller.id=target_user OR caller.role='ADMIN'))
  AND app.office_membership_exists(t,o,target_user);
END;
$$;

COMMIT;
