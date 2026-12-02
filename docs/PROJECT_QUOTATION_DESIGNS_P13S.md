# Project quotation designs - P13S

## Behaviour

Settings > Document templates > Quotation now has an **Applies to** selector.
Choose Company default, or Project override and a project belonging to that
issuing company. Both use the same content editor, dynamic sections, PDF styles,
preview and publication controls. Changing scope is disabled while edits are
unsaved, so switching projects cannot discard a draft.

New quotations resolve their design from the linked opportunity's native company
and property context. Selection order is the nearest enabled project design,
then enabled ancestor designs, then the company default, then standard rendering.
This follows arbitrary project depth; launch phases remain scheduling entities
and do not create another design ownership boundary. The latest version decides
whether a project override is enabled. Disabling it resumes inheritance and
never revives an older enabled version of that project's design.

A project's first unpublished version starts from inherited formatting and is
disabled until explicitly published and enabled. Publication does not alter
prices, charges, instalment schedules, source relationships or access grants.
Commercial quotation templates continue to prepopulate commercial terms; these
company/project document templates control presentation and wording.

## Preservation and access

- `RealEstateQuotationTemplate` is native addon storage with tenant/project/company
  foreign keys, positive consecutive versions, immutable history and forced RLS.
  Company-default storage and existing issued-document foreign keys are unchanged.
- Administrators publish with Document templates Read/Edit and project visibility.
  Project choices respect company, active hierarchy and native project scope.
- Sales users may use a published design for an opportunity they can access
  without receiving template configuration or project-directory permissions.
  The narrow database projection checks tenant, active identity, modules, source
  office/sharing access and the project's issuing company.
- Quotation requests cannot choose an arbitrary project's design. Submitted scope
  and version only confirm the server-resolved selection. Stale scope/version
  pairs are rejected, including different projects with the same version number.
- Each saved revision freezes its selected design and optional scope metadata.
  Ordinary edits retain that design. **Load current design** explicitly refreshes
  it. Issued PDFs continue to reuse their archived bytes; publication does not
  regenerate historical files.
- Project-publication audit events retain project ownership and require the
  template/project read permissions and active modules in the composed report.

## Release and verification

Migration: `20261202000100_project_quotation_designs`.
It adds empty override storage and guarded functions; no client data, permissions,
company designs or existing quotation snapshots are rewritten. Deploy the
migration together with the application changes before using the new selector.

Use `node scripts/test-sales-orders.cjs --quotation-layout` for disposable local
database verification, including rollback/data preservation and company/project
inheritance, version collisions, tenant/permission/module boundaries and frozen
snapshots. The shared document-editor browser suite uses synthetic mocked APIs
and covers project selection, preview, publication, switching back to the company
default, disabling an override and mobile width. No hosted business data is used.

This implementation remains local until a separate push/deployment instruction.

Verified on 2026-12-02: all 92 isolated quotation/order checks passed, including
both new project-design integration cases. The migration rehearsal preserved all
184 preceding tables/policies and verified rollback and runtime RLS/grants.
The editor publication/scope-switching browser flow and existing reference-style
flow passed; the mobile override screenshot was inspected. Resource/audit
ownership checks, TypeScript, targeted lint, Prisma validation and the optimized
webpack production build passed. Build invoked Next directly, so no deployment
migration wrapper ran. The disposable database was removed.
