## Company document typography (2026-12-23)

Settings > Companies and offices > Document typography defines the Noto Sans
sizes shared by the company's new documents and project templates. The default
sizes in points are 17 for titles, 12 for section headings, 10 for body text,
9 for table headers and cells, 11 for highlighted totals, 9 for terms and 8
for footers. Titles, headings, table headers and highlighted totals are bold.

Template editing and publication discard legacy inline sizes and table header
weight overrides. Direct emphasis, lists, alignment, spacing and colours remain
editable. New documents capture the issuer's profile at preparation. New
quotation revisions also capture it when using the standard layout. Old
snapshots without a profile retain legacy rendering and issued files stay
archived. This supersedes the November selected-text size controls below.

## Dependency and table compatibility (2026-12-19)

Use the lockfile for reproducible installs. The authentication packages
declare older optional Nodemailer peers. Both resolve to the application's
Nodemailer version through npm overrides. Nodemailer provides its own types.
The Prisma 6 configuration overrides are limited to deepmerge-ts and Effect.
ExcelJS uses the patched ZIP reader and its archiver utilities use the
patched glob package. The ZIP reader loads in Node so that bundling does
not pull in an optional S3 client for local workbook processing.

Review these overrides when upgrading each parent package. Check a clean
install, Prisma generation, production build, authentication, offline mail
rendering and workbook round trips. Validate SMTP delivery in a controlled
mailbox before release. The local regression suite sends no real email.

TanStack v8 uses the shared `useDataTable` hook described in the conventions.
Reads deferred by `startRequest` are cancelled before they start if their
effect is immediately cleaned up. Forward its signal for cancellable reads.

## Concurrent CRM writes and office access plans (2026-12-19)

After verifying the recovery backup and applying the receivable checks,
apply `20261218000300_reuse_office_access_plans` through the controlled
migration workflow. It replaces the SQL wrappers for
`app.office_membership_exists` and `app.business_office_access` with stable
PL/pgSQL functions. PostgreSQL can reuse the query plans on each connection.
Each call still checks the current tenant, user and grants. The predicates,
owners, grants and security settings are preserved. No business rows change.
Unexpected function definitions or a lock wait over five seconds abort the
migration. Investigate the difference before retrying.

Single enquiry creation keeps serializable isolation. After a confirmed
transaction conflict, it waits outside the transaction with randomised
backoff and schedules up to 12 retries within 12 seconds. This is a retry
budget, not an end-to-end request timeout. Each attempt checks access again.
Exhaustion returns HTTP 409. Validation failures, stale versions and uncertain
commit results do not trigger this retry. Other CRM operations retain their
existing retry policies.

Verify with the office access integration tests (including identity changes
and revoked grants on one connection), the CRM retry unit tests and the
isolated concurrent enquiries browser test. The latter writes synthetic
records and must only run on a disposable local test database.

## Receivable validation and first staff leave visit (2026-12-18)

Apply `20261218000200_validate_receivable_checks` through the controlled
migration workflow before releasing this build. It validates the two category
checks and the schedule position check added to existing tables in December.
PostgreSQL scans existing rows. A failed check or a lock wait over five seconds
rolls back the transaction. Investigate the affected constraint before retrying.
Leave the recovery gate enabled. The migration does not edit business rows.

The leave list, options and request creation share a tenant-scoped profile
lookup. Concurrent first visits use a conflict-safe insert and read the saved
profile without updating its settings. The local leave-office browser suite
checks both initial requests and a reload.

## Confirmed order amendments (2026-12-18)

Use **Sales Orders → Actions → Amend applicants and charges** before opening
receivables. Use Sales orders → Request alongside Read and Confirm for staff who
prepare amendments. This does not grant date correction or approval access.
Existing editors with confirmation access retain the ability to request changes.
The requester can add a co-applicant already
recorded on the linked opportunity and correct known order-level extras. An
entered amount replaces the previous fixed value or percentage with a fixed
amount in the order currency. Leave other fields blank. Pending charges stay
pending. Include the source reference and a reason.

A different user with approval and confirmation access reviews the changes.
Approval rechecks the source, permissions, customer requirements, verification,
financial locks and order version. Decline or withdraw a stale proposal and
prepare a new one. History records both decisions and requests. Approval keeps
the primary customer, consideration, instalments, allocation, quotation revision
and issued archives intact. Reissue documents separately when appropriate.
Receivables, invoices or accepted tax pricing block this operation.

Apply migration `20261218000100_sales_order_amendments` before deploying the
order service. It creates an append-only event table with tenant, office and
sharing policies. It leaves existing business records untouched.

## P13S contextual bulk-selection toolbar (2026-12-05)

Enquiries and Opportunities now replace the normal list controls with one shared
page-selection bar: count, Assign selected and Cancel. The redundant Actions >
Cancel menu is removed. Review cancellation retains selected rows; selection
cancellation restores browsing without a write. Native assignment access, audit,
conflict checks, batching and page resets remain unchanged. No migration or
business-data change is required. The optimized build, lint, 13 assignment checks
and desktop/mobile browser flow passed; screenshots were inspected. Production
rollout is verified separately. See [BULK_ASSIGNMENT_P13S.md](BULK_ASSIGNMENT_P13S.md).

## P13S focused receipt tables and amount words (2026-12-04)

Receipts can insert an optional payment-details table and an exact English
amount-in-words field through the shared editor. Provider-declared source fields
preserve mandatory payment/balance/notice checks without changing legacy layouts,
posting, permissions or archives. The Ewissen design uses paired grey customer/
booking cards, a banded payment table and a separate digits-and-words row.
No migration is required. See [RECEIPT_TABLE_P13S.md](RECEIPT_TABLE_P13S.md).

## P13S on-demand bulk assignment controls (2026-12-04)

Enquiries and Opportunities List now use the shared **Actions > Assign records**
menu. Normal browsing has no checkbox column. Selection is temporary and page
scoped: cancel, completion, pagination, filters, refresh and Kanban/List changes
remove it. The existing review, bounded batches, native access/version checks,
inherited-work handoff and mandatory audit are unchanged. No migration or data
backfill is required. See [BULK_ASSIGNMENT_P13S.md](BULK_ASSIGNMENT_P13S.md).

## P13S payment demands (2026-12-05)

A reusable receivables demand provider joins the shared company template editor
and order-document lifecycle. The disabled starter uses the quotation's
charcoal/orange presentation without heading underlines. It separates unpaid dated dues from future,
undated and full outstanding balances, retains repeated rows, checks financial
record scopes and freezes source facts/issued bytes through existing controls.
Company administrators explicitly publish reviewed template versions. Preparation
and issuance retain existing financial access, source locks, archive and audit
controls. No migration, automatic delivery or payment posting is introduced.
See [PAYMENT_DEMAND_P13S.md](PAYMENT_DEMAND_P13S.md).

## P13S project quotation overrides (2026-12-02)

Company quotation defaults now support native project overrides through the
shared template editor. New quotations inherit the nearest enabled project or
ancestor override before falling back to their issuing company design. Disabling
an override restores inheritance. Scope/version checks reject stale selections;
ordinary edits and issued archives keep their frozen presentation. Native addon
storage, source-bound use and project audit registration preserve existing access
boundaries. The additive migration has been rehearsed only in a disposable local
database. No production data or settings have been changed.
See [PROJECT_QUOTATION_DESIGNS_P13S.md](PROJECT_QUOTATION_DESIGNS_P13S.md).

## P13S quotation/payment-plan presentation (2026-12-02)

The Ewissen reference was compared with the current company template and a saved
quotation using read-only requests. A client-specific editable draft uses the
shared editor and renderer; it does not install a company-specific PDF engine.
The optional item-specification section uses bounded, frozen addon facts and an
accepted physical measure. Informational equivalent rates never alter commercial
quantity or calculations. Compact pricing fields retain all totals and the
pending-charge notice. Table-row padding is an optional shared style control;
existing appearance remains unchanged when it is absent. No migration, company
publication, client-record edit or deployment is included in this local work.
The subsequent `design.pdf` reference is supported by opt-in shared charcoal/
orange styling, grey information panels, dark striped tables, emphasized totals,
split sign-off and automatic continuation headings. Every dynamic row is retained;
the sample spans two pages and longer content continues naturally. Preview-only
banners and vector panels preserve the ordinary digital/letterhead distinction.
The latest requested refinements also include muted/right-aligned fact rows,
structured orange square separators, dynamic two-column summary tables, a
highlighted instalment total and a rounded registration/QR card. These remain
editable section settings; all accepted rows and financial values are retained.
See [QUOTATION_PAYMENT_PLAN_P13S.md](QUOTATION_PAYMENT_PLAN_P13S.md).

## P13S daily call report - locally verified (2026-12-02)

Activities now includes Daily call report, with shortcuts from the dashboard,
Sales reports and Activity overview. Staff default to today's own completed/logged
calls in the business time zone. Counts show attempts, answered, no answer, other
outcomes, unique contacts and calls with a readable saved next follow-up. Manual
and rule-created next steps remain separate from completed call attempts.
The shared outcome registry drives completion validation, report classification
and native list filters; count links open filtered Activities. Manager team and
staff filters retain current report/action/record/office limits. Personal access
needs Activities/Reports Read and no sales-source permissions.

Fifty-two targeted server/navigation checks and six real-browser flows passed,
including the dashboard navigation regressions. TypeScript, targeted lint and the
optimized build passed. Desktop/mobile screenshots were reviewed. No migration,
hosted tenant-data edit or permission grant is required. This work is local and
has not been pushed or deployed. See [CALL_REPORT_P13S.md](CALL_REPORT_P13S.md).

## P13S dashboard links to native lists - locally verified (2026-12-02)

Dashboard metrics now open Enquiries, Opportunities, Activities or Quotations
with explicit typed widget conditions and the module's normal list controls.
The shared selection banner explains the cohort and clears to a fresh normal
list. Opportunity widgets start in List across all pipelines; instalment widgets
show instalment rows linked to their source quotation. Dates, attribution,
current revisions, record scopes, office/RLS and module gates are preserved.
Fresh navigation no longer implicitly restores another visit's filters; Back and
save-return retain the owning list's filters and page. No migration or client-data
change is required; production has not been updated by this local verification.

Thirty-six targeted dataset/dashboard/CRM/access checks and five real-browser
flows passed, including bulk assignment regression, permission loss, multiple
pipelines, instalments, search, page return, reload and mobile layout. TypeScript,
targeted lint and the optimized build passed. Updated desktop/mobile screenshots
were inspected. Six shared-navigation browser regressions also passed, including
save-return, identity isolation, blocked storage, page bounds and other module
lists. The disposable database was removed. See
[DASHBOARD_LIST_NAVIGATION_P13S.md](DASHBOARD_LIST_NAVIGATION_P13S.md).

## P13S shared bulk assignment - locally verified (2026-12-01)

Enquiries and the opportunity List view now share explicit record selection,
staff confirmation, bounded batches, progress and per-record outcomes. Selection
is confined to the current page and clears on page/page-size/filter changes;
confirmation lists the selected records and target staff. Existing Edit and
Assign scopes, team membership, native office boundaries, optimistic versions
and strict audit apply to each atomic handoff. Enquiries reuse individual-edit
rules for inherited open follow-ups; completed and independently assigned work
retain their staff. Opportunity assignment preserves enquiry/activity owners
and saved commercial facts. No migration or permission change is required.

Thirteen shared/runtime-role checks and the desktop/mobile browser flow passed,
including stale rows, cross-tenant/office denial, Restricted work, audit rollback,
single-record handoff regression, page selection resets and 20-record requests.
The broader CRM/access regression run passed 26 checks; TypeScript, targeted lint
and the optimized build passed. Screenshots were reviewed. Isolated local test
databases were removed; these checks made no hosted business-data changes.
See [BULK_ASSIGNMENT_P13S.md](BULK_ASSIGNMENT_P13S.md).

## P13S contact related records (2026-12-01)

Contacts now have a Related records tab for scoped sales, collections and issued
document navigation. Lists load one selected page at a time; saved quotation and
order participants are matched by immutable PERSON references. Document discovery
delegates to the owning source service. Eight integration checks and the
desktop/mobile browser flow passed, including Restricted sharing, explicit grants,
native office boundaries, historical participants and safe issued metadata. The
optimized build, TypeScript and targeted lint passed; screenshots were reviewed.
No migration, assignment, permission or business-data change is involved. See
[CONTACT_RELATED_RECORDS_P13S.md](CONTACT_RELATED_RECORDS_P13S.md).

## P13S company quotation designs (2026-11-28)

Quotation uses the shared company document-template registry, editor, dynamic
fields/sections, styling and printing controls. New quotations inherit their
issuing company's enabled design; existing quotations can explicitly load it
and save a new immutable revision without changing commercial fields. Historical
revisions and issued archives retain their saved presentation. Letterhead copies
are derived from archived branding layers. No migration or access-policy change
is needed. Local verification passed 72 automated checks, nine browser flows,
optimized build and lint; synthetic PDFs and screenshots were visually reviewed.
See [QUOTATION_COMPANY_TEMPLATES_P13S.md](QUOTATION_COMPANY_TEMPLATES_P13S.md).

## P13S unpriced extra collections (2026-11-28)

Known receivables can be opened while saved extra charges remain unpriced. Staff
with Receivables Create can confirm each extra once with a reason; the shared
ledger appends a charge and updates the balance without repricing the agreement
or its instalments. Current receipt notices disclose unpriced extras, and issued
archives remain fixed. See [PENDING_CHARGES_P13S.md](PENDING_CHARGES_P13S.md).

## P13S selected-text font size control (2026-11-26)

The shared document editor provides a Font size selector for selected text and
dynamic fields, including numbered terms. Default size removes the override;
mixed selections are identified explicitly. Sizes are bounded integer points
(8–36), persisted in the existing layout JSON and resolved by the shared PDF
renderer with measured wrapping, line heights and list markers. Bold, italic,
underline, safe links, scripts and heading semantics remain independent. Pasted
sizes are accepted only within the same bounds. No dependency or migration is
required; existing templates and issued archives are unchanged.

Local verification covers schema bounds, dynamic field resolution, numbered
terms, mixed-size columns/pagination and quotation snapshots. The browser checks
exercise selection, paste, undo/redo, Default size, preview, publication, reload
and mobile containment against isolated API fixtures. An Ewissen receipt preview
with only its terms changed to 8 pt was rendered and visually inspected as one
page; this did not publish or update production configuration.

53 model/PDF/quotation checks passed. The broader editor run passed 36 cases and
exposed a starter-reset sign-off ordering issue; that was corrected and all three
targeted font/reset browser checks passed on rerun. Reset now uses the source
catalog so its signature block matches the normal editing projection. Evidence:
`tmp/font-size-tests.log`, `tmp/font-size-browser-all.log`, `tmp/font-size-browser-reset.log`,
`tmp/font-size-build.log`, `tmp/issuer-release/font-size-preview-1.png`.

## P13S shared issuer and signature block (2026-11-25)

Company document editing exposes the issuer/signatory/contact sign-off as a
shared dynamic block with Move up/Move down and drag/cut-paste placement. The
prepared payload supplies its identity; PDF style retains signing-space and
emphasis controls. The renderer handles it within normal flow and columns,
retaining protected page footers and letterhead behaviour without duplication.
Old stored layouts keep the same automatic sign-off; opening an editor adds
only an unsaved projection until a reviewed version is published. Quotations
and statutory signature controls retain their existing behaviour. No migration,
permission change, new dependency or issued-archive rewrite is required.

The production build and 111 automated document/receipt checks passed. Regression
coverage includes old-versus-explicit sign-off geometry, dynamic issuer identity,
required sections, duplicate rejection, columns/pagination and letterhead copies.
The browser regression exercises movement, preview, publication, reload and
mobile layout. Private evidence: tmp/receipt-release/issuer-full-suite.log;
tmp/industry-release/ls-erp-sales-orders-df0a72da946e.log; tmp/issuer-release.

## P13S configurable document columns - locally verified (2026-11-25)

The existing shared editor now supports one-to-three-column rows containing normal
wording, headings, dynamic fields and repeating sections. Reducing the count
preserves all cell content; Single column unwraps in reading order. Section display
controls provide bold compact labels, optional table headings and right-aligned
trailing columns. Applicant names remain visible. Required fields/sections are
validated inside containers; ambiguous property values still fail closed.

The shared PDF renderer continues each column independently on the same pages,
resumes full-width content below the longest cell and retains repeated table
headers, full-page branding and protected footers. No new editor library, HTML
engine, industry-specific renderer or database migration was introduced for
columns. Existing stored layouts and issued archives are unchanged. The separate
pending receipt-details migration/application release is still required for its
new financial facts.

Validation: production build/TypeScript and targeted ESLint passed. The isolated
receipt/document run passed 102 automated checks plus seven browser flows. A
further 18 column/quotation checks passed, overlapping seven column tests from
the full run (113 distinct automated checks in total). Native migration rollback
and preservation checks passed, including all 183 prior business tables. Desktop
and mobile editor captures, independent continuation/letterhead pages and the real
browser receipt PDF were inspected. The private Ewissen draft retains all 11
saved terms in a one-page sample. No production configuration or business data
was written; no commit, push or deployment was performed.

Evidence: tmp/industry-release/ls-erp-sales-orders-204c76ac16b5.log;
tmp/ewissen-receipt-template/columns-quotation-tests.log; test-results/local-access;
output/pdf/ewissen-payment-receipt-columns-preview.pdf. See
DOCUMENT_LAYOUT_COLUMNS_P13S.md and RECEIPT_PAYMENT_DETAILS_P13S.md.

## P13S payment allocation and receipt details - locally verified (2026-11-25)

The shared payment flow supports explicit allocations to existing instalment or
extra-charge lines alongside the existing automatic due-date allocation. Optional
payer bank and transfer/instrument details are immutable payment facts. Receipts
capture scheduled amounts, this payment, line balances and the separate total
order outstanding as of issuance. A later payment/refund invalidates a prepared
review without rewriting an issued PDF. Real Estate contributes accepted property
facts through application composition; the receivable module imports no industry
code and does not query current catalogue values to rebuild accepted facts.

Migration 20261125000100_receipt_payment_details passed forced rollback and exact
preservation checks for all 183 preceding business tables and existing policies.
It adds two empty optional payment columns and a native exact-balance evidence
guard; existing payment/permission/template/document rows remain unchanged.
The migration and matching application need a coordinated release for new
receipt issuance. No hosted migration, template publication, commit or push was
performed in this implementation step.

Validation: production build/TypeScript, targeted ESLint and whitespace checks
passed. The final isolated run passed 78 document/receivable/access tests and
six real browser flows, including selected-line allocation, bank details,
partial receipt issuance, historical/refund downloads, template editor and
letterhead regressions. Desktop/mobile captures and the real generated receipt
PDF were inspected. The prepared Ewissen sample retains all 11 saved terms and
fits one page with compact 9 pt styling; longer records can paginate normally.
Production remains unchanged. See RECEIPT_PAYMENT_DETAILS_P13S.md. Private
evidence: tmp/industry-release/ls-erp-sales-orders-94429a472ee5.log and
tmp/ewissen-receipt-template. Draft output:
output/pdf/ewissen-payment-receipt-updated-preview.pdf.

## P13S Bliss Aqua section/phase setup - production verified (2026-11-24)

User-authorized tenant configuration added Bliss Aqua Triangle/BAT as a child
of Bliss Aqua/BAQ. The existing Bliss Aqua Square/BAS and every prior project
record were verified unchanged through the authenticated APIs. Triangle inherits
the root's office/company boundary. Four root-owned phases were created through
the normal audited API: Square - Phase 1/PH01, Square - Phase 2/PH02,
Square - Phase 3/PH03 and Triangle - Phase 4/PH04. All are PLANNED with no opening
date; the client's booking release decisions remain pending. Creating them did
not assign units, create inventory, change access grants or rewrite sales.

The client-review v3 workbook now uses project_code BAS for 132 PH01-PH03 plots
and BAT for 57 PH04 plots. Original plot numbers, optional BAQ-prefixed unit codes,
areas (49,296 sq m), phase membership and open-area exclusions remain intact.
The real import file reader verified exact v3 headings, 189 plain-value rows and
leading zeros. The source workbook remains unchanged. BAQ-01 availability still
needs client confirmation; prices and PLC remain blank. No inventory was imported
and no application release/migration was performed. Private setup and screenshot
evidence: tmp/ewissen-phase-setup; workbook verification: tmp/inventory-v3.
Use the updated output in outputs/ewissen-inventory-20261124-v3-sections; the older
v3 copy remains untouched because it was open in another application.

The user subsequently confirmed all 189 units are currently available. A further
review copy in outputs/ewissen-inventory-20261124-v3-available sets every row to
AVAILABLE, resolving BAQ-01's placeholder without changing the original workbook.
The ERP parser verified all required fields and both section counts. This remains
a file-only availability update; no inventory was created and phase booking status
is still Planned pending an explicit booking-release decision.

The user then authorized opening only Phase 2. The normal version-checked,
audited production API changed PH02 (Square - Phase 2) from Planned to Open,
with no opening-date delay. PH01/PH03/PH04 and the parent project were verified
unchanged. Live UI shows one Open phase and three Planned phases. This makes
the 46 PH02 plots eligible for new holds after inventory import, subject to the
ordinary availability/access checks. No inventory or sales were created.
Updated workbook: outputs/ewissen-inventory-20261124-v3-phase2-open.
Evidence: tmp/ewissen-phase-setup/phase2-open.json and live-phase2-open.png.

## P13S Ewissen code configuration - production verified (2026-11-24)

User-approved codes are live: companies BBT/EWI/EGD/EIL and main projects
ALT/DWH/DMH/LTV/SAR/BAB/BAQ/BFM. The existing child Bliss Aqua Square/BAS,
office codes, units and phases were retained. Ten audited code-only updates
preserved all other data across 184 public tables and all security metadata;
encrypted recovery and exact rollback were verified. Authenticated APIs and
company/project screenshots verified the live result. This was configuration
only: production stays on 164 migrations; no app deployment or schema change.
See UNIT_NOMENCLATURE_P13S.md and private evidence in tmp/ewissen-code-update.

## P13S optional catalog pricing - locally verified (2026-11-21)

Both import profiles accept undecided prices and blank currencies. Prices remain
null and display **Price not set**, distinct from explicit zero. New interactive
items default currency from tenant Settings; omitted currency on existing items
retains the saved currency. Uploads capture the tenant default once in immutable
import metadata; explicit overrides remain supported, and source cells stay intact.
Earlier uploads without a captured currency cannot silently adopt a new default.

Selecting unpriced stock leaves quotation rate empty. Existing numeric validation
requires an explicit negotiated rate before saving; order confirmation and saved
commercial evidence retain that agreed amount despite subsequent catalog changes.

Migration `20261121000200_catalog_optional_pricing` passed forced rollback and
preservation of all 183 prior tables. The guarded local demo has 168 migrations;
its 183 business tables were verified unchanged. Final 27 native/unit checks,
including the 1,000-row import, and three production-build Chrome flows passed.
Desktop/mobile screenshots inspected; build, TypeScript, lint and whitespace
checks passed. Evidence: `tmp/catalog-optional-pricing-native.log`,
`tmp/catalog-optional-pricing-build.log`, `tmp/catalog-optional-pricing-local-migrate.log`.
No hosted data, settings, deployment or client workbook changed.

## P13S unit nomenclature - local implementation (2026-11-21)

Property unit numbers, optional unit codes and generated internal catalog
references are separate. Physical project/building nodes define duplicate scope;
launch phases never create duplicate stock namespaces. Unit codes preserve
case/punctuation. Existing project codes, ownership, access, catalog references
and frozen commercial evidence are retained. Full-context catalog/search/selection
labels feed new quotation references; copied descriptions respect the existing
300-character limit. Generic products keep their established code/name workflow.

Property import v3 uses required unit_number and optional unit_code/floor;
older v1/v2 jobs remain read-only history. The additive migration passed forced
rollback and preservation of all 183 prior tables, including staged import
history and archived snapshots. Local demo has 167 migrations. The selected 148
native/unit checks passed, plus two long-description/Unicode checks; a final
focused rerun passed all 13 catalog/presentation tests. Three production-build
browser flows passed. Desktop/mobile screenshots and a generated property PDF
were inspected; final build, TypeScript, lint and whitespace checks passed.
All business writes used isolated synthetic tenants; only the guarded schema
migration touched the persistent local demo. No hosted data or deployment changed.
See UNIT_NOMENCLATURE_P13S.md. Evidence: tmp/unit-nomenclature-native-browser.log,
tmp/unit-nomenclature-focused-final.log, tmp/unit-nomenclature-build-final.log,
and tmp/industry-release/ls-erp-sales-orders-c882ebb78a1a.log for migration rehearsal.
The first native attempt exposed one obsolete test lookup and an older-unit PDF
code fallback; both were corrected before the passing rerun.

## P13S item charges - local implementation verified (2026-11-19)

Generic catalog defaults and reviewed quotation-line charges support per-item
percentages/fixed amounts, including PLC, without Real Estate-specific pricing.
Included/extra totals flow through frozen quotations, standard/custom PDFs,
orders, receivables and item-wise commercial billing. Explicit refresh copies
current defaults; existing snapshots and access grants are preserved. Import
template v2 adds optional charge columns to both profiles; v1 history is read-only.

Both additive migrations passed forced rollback and preservation of all 183
pre-existing tables. The local demo now has 166 migrations. All 87 selected native/
unit checks and three production-build browser flows passed, including 1,000-row
catalog import, tax approval guards, previous invoice/rounding flows and reviewed
charge overrides/removal/refresh. Desktop/mobile screenshots and the generated PDF
were inspected; the 8% example reconciles INR 1,000 + INR 80 = INR 1,080. Build,
TypeScript, targeted lint and whitespace checks passed. Writes were confined to
disposable synthetic test databases and the guarded local demo migration. Nothing
was pushed or deployed for this change. See ITEM_CHARGES_P13S.md.

## P13S standard catalog import - local implementation verified (2026-11-19)

Fixed Excel templates support general products/identified units and an optional
Real Estate profile. There is no field mapping. Shared bounded CSV/XLSX parsing
and safe CSV output now live in platform/imports, reused by enquiry import.
Catalog owns creator-private staging, validation, correction sheets and resumable
25-row batches; addons resolve existing source codes and retain canonical checks.
Existing items are never updated; reservations, bookings and payments are not
invented. Interactive and imported writes use the same catalog mutation/audit.

The additive migration passed forced rollback and exact preservation of all 181
previous tables. Local demo now has 164 applied migrations. Twelve new import/
ownership checks and 43 existing catalog/enquiry-import/phase/reservation checks
passed, including a 1,000-row exactly-once run, duplicate/error reupload, tenant/
creator isolation, changed-code binding and failed-audit rollback. Two real local
browser flows passed template download, validation, correction download, reload,
confirmed import and existing quotation selection. Desktop/mobile screenshots were
inspected; build, TypeScript and targeted lint passed. Synthetic test records were
confined to disposable local databases. Nothing was pushed or deployed; production
and live Ewissen inventory remain unchanged. See CATALOG_IMPORT_P13S.md.

## P13S hierarchy and launch phases — staging verified (2026-11-19)

Application source `d1f7752` is READY on staging deployment
`dpl_39Np75c2vbPtVBzEp2xkk9L9rVbT`; staging and local demo have 163 migrations.
The first two migrations preserved all 179 pre-existing staging tables exactly.
Hosted acceptance exposed a missing INSERT grant for Supabase's non-superuser
security-definer owner. Migration 163 restores only the protected writer's grant;
all 181 then-existing tables and previous history were preserved. Runtime ancestry
writes remain denied. The test harness now reproduces the non-superuser case and
passed 61 selected native checks plus rollback/preservation rehearsals.

Public-API and browser acceptance passed in a new synthetic staging tenant:
six levels, root-inherited company/office, descendant sales selection/conversion,
phase creation/editing/scheduling, blocked new holds, retained idempotent holds,
allocation, payment recording and assigned-staff access with edit denial.
Desktop/mobile screenshots were inspected without overflow or page errors.
No unexpected server errors occurred on the corrected deployment. QA writes were
confined to synthetic staging tenants. Production aliases still use
`dpl_6apr35DzyupqvYnN4PGavipXnMck`; main, production data and Ewissen settings
were not changed. Evidence: `PROJECT_HIERARCHY_P13S.md` and
`PROJECT_LAUNCH_PHASES_P13S.md`.

## P13S project launch phases — local implementation (2026-11-19)

Structural hierarchy and launch phases are separate. Root-owned phases have
Planned/Open/Paused/Closed booking states and optional opening times. Units opt in
at any hierarchy depth; unphased units retain existing behaviour. A batched catalog
addon hook and native admission guard gate new holds only. Existing holds,
allocations, payment flows, source ownership and issued facts remain unchanged.
Migration 162 adds empty phase configuration and nullable unit assignment.

All 63 native phase/catalog/reservation/order/receivable/ownership checks passed,
including audit rollback and concurrent phase edits. Migration rollback and exact
preservation of the preceding 180 tables passed, as did build/TypeScript and
targeted lint. The real browser flow passed creation, editing, UTC scheduling and
unit assignment; desktop/mobile screenshots were inspected without overflow or
page errors. Local demo has 162 migrations. No staging/production changes or deployment. See
`PROJECT_LAUNCH_PHASES_P13S.md`.

## P13S multi-level project hierarchy — local implementation (2026-11-19)

Projects support successive child levels with root-inherited company/access,
breadcrumbs, lazy tree navigation and descendant selectors/filters. Migration 161
derives read-only ancestry indexes and preserves existing record identities,
assignments and accepted snapshots. Launch phases remain a separate increment.
Verification and release details: `PROJECT_HIERARCHY_P13S.md`. This increment is not
deployed to staging or production.

Local verification passed: 61 hierarchy/CRM checks, 83 commercial-flow checks,
27 native office checks and two real browser flows. Desktop/mobile/tree captures
were inspected. Migration rollback and preservation of all 179 preceding tables
passed, as did build/TypeScript/lint. The local demo has 161 applied migrations;
no live Ewissen data or production configuration was changed.

## P13S project/company ownership - production released (2026-11-18)

Main/staging application source is `cbb6c64`. Production
`dpl_6apr35DzyupqvYnN4PGavipXnMck` and staging
`dpl_4KReX1bpWTzrYcVHLXuT77xY7xLb` are READY with 160 migrations; all aliases
were verified and application access is restored. The frozen backup and 16 stored
files/references were restored/verified before the atomic ownership move.
All original 3,072 enquiries, 48 opportunities, nine project/phase records,
263 activities, 3,072 contacts and one account were retained. Every active user's
runtime action/record populations matched for the original inventory after
reopening. Eight project/company mappings, inherited phase ownership, moved sales
office labels and desktop/mobile layouts passed authenticated read-only checks.
No production test fixtures or commercial/KYC document rewrites were made. See
`PROJECT_COMPANY_OWNERSHIP_P13S.md` for cutover evidence, the resolved local pooler
verification cooldown and remaining company tax/bank/template setup.

### Implementation and pre-release verification

Projects, enquiries and opportunities display saved company/office. New independent
forms share an explicit creation chooser; phases and conversions inherit their
source. Migration 160 adds only read-only office labels. The offline pre-commercial
utility moves reviewed source families and preserves native ownership guards.

Verification passed: 56 native checks, nine reassignment tests, 61 CRM unit checks,
seven browser scenarios, TypeScript, targeted lint and production build. Desktop
and mobile ownership layouts were inspected. A fresh encrypted Ewissen backup was
restored internally: all eight users retained exact application action/record
populations after moving five projects, 26 enquiries, 19 opportunities, nine
activities and one import batch, with ten additional office grants across six
users. All 3,072 enquiries and existing profile/party/KYC/history data were retained;
full rollback passed. See `PROJECT_COMPANY_OWNERSHIP_P13S.md` for native-access
comparison details and the reviewed company mapping.

The local demo and staging reached 160 migrations. Staging metadata migration
preservation passed. Hosted acceptance exposed portalled form-submit bubbling;
the shared edit-panel fix now passes all seven local browser checks, including
zero parent-project POSTs when applying an office choice. Hosted staging
acceptance passed on `d3053ed`, including desktop/mobile inspection and inherited
phase ownership. The nine cutover checks also pass with password-authenticated
PostgreSQL; scoped readers explicitly preserve pg's non-enumerable password and
retain their authenticated verifier while new logins are blocked. That verifier
is closed before writes; no extra operator role memberships are granted.
The offline production entry point requires the registered production
identity, verified TLS, reviewed source, a verified backup/copy rehearsal and
drained maintenance. The subsequent production cutover is recorded above.

## P13S automatic verification checklist context — production released (2026-11-17)

GitHub main/staging and both hosted environments now use `b8c9d29`. Production
`dpl_HvDtcaKAwg2nQ9MbCNvRtQqseT7p` and staging
`dpl_B5sLXREwvuDTLQMUFg6giwXRj5NF` are READY; domain mappings were verified.
Both databases retain 159 applied migrations with none pending. Ewissen's seven
module/access/verification configuration table snapshots match before and after
release; no production documents or business records were changed.

Public tenant/platform sign-in checks passed. After the user renewed the dedicated
Chrome login, authenticated Ewissen read-only smoke passed five views, default
Customer verification with no redundant checklist dropdown, automatic Verification
tab/participant context and role-scoped API version checks. Desktop/mobile captures
were inspected without horizontal overflow. No upload or business write was
submitted. Functional evidence also includes the 68 native checks, 17 local browser
flows and both hosted staging tests. See `P13S_VERIFICATION_CHECKLIST_CONTEXT.md`.

## P13S automatic verification checklist context — staging verified (2026-11-17)

Ordinary contact/account verification defaults to Customer and hides equivalent
role choices. A Verification checklist selector appears only for different
configured requirements. Opportunity/order participant summaries link directly to
the correct contact/account verification tab with the participant role supplied
automatically. Explicit role views show that role's submission/review/status and
retain the global case token for writes. Existing role-specific approvals, native
checkpoints, private access and immutable history remain unchanged.

Build, TypeScript, lint, 12 focused unit checks, 68 native checks, all 17 local
browser flows and both hosted staging acceptance tests passed. Desktop/mobile
captures were inspected. Source `c89cc13` is READY on staging
`dpl_9UZqEMgjCkN38FZtruaj7Gi8NvEe`. No schema migration or production change was
needed; production remains on the deployment below. This increment is local/staging
only. See `P13S_VERIFICATION_CHECKLIST_CONTEXT.md`.

## P13S clearer customer verification workflow — production released (2026-11-17)

GitHub main/staging and both hosted environments now use `e351a64`. Production
`dpl_4dLeTyXmvWEQfeR1LpNqc1ogAEeF` and staging
`dpl_4AeRx1CMy6c22uygpTpuuS5G9ABT` are READY; all production and staging aliases
were verified. This UI-only release required no maintenance or migrations. Both
databases retain 159 applied migrations with none pending.

Authenticated Ewissen read-only smoke passed five views, the new workflow tabs,
next-step navigation and cleanup confirmation cancellation. Existing image
selection, crop thumbnail, immediate size validation and mobile overflow checks
also passed. Desktop/mobile captures were inspected. Modules, profiles and
verification configuration match the pre-release snapshot; no production upload
or business change was submitted. See `P13S_VERIFICATION_WORKFLOW_UI.md`.

## P13S clearer customer verification workflow — staging verified (2026-11-17)

The shared verification panel now separates Documents, Details & review and File
management. Clear status labels distinguish uploads from approval; a next-step
button opens the review form while preserving draft facts. Progress stays beside
the upload action. Inactive preservation/retention details are collapsed, and
business-wide unfinished-upload cleanup is under Advanced cleanup with confirmation.
Existing private access, independent decisions and removal safeguards are retained.

Build, TypeScript, lint, 67 native checks, 14 local browser flows and both hosted
staging acceptance tests passed. Desktop/mobile captures were inspected. Source
`f66654a` is READY on staging `dpl_HARY6EKY3jBERMMnuKirjW2thMP7`.
Production remains on the deployment below; no migration, permission change or
production write accompanied this increment. See `P13S_VERIFICATION_WORKFLOW_UI.md`.

## P13S upload selection, thumbnails and progress — production released (2026-11-17)

GitHub main/staging and both hosted environments now use `721dfa6`. Production
`dpl_6dW9a4R9rQjMgGNxUS2tAjcF6Wze` and staging
`dpl_8UyfmUVkoyGf1vwqMVcBwZf9X2rs` are READY, and their domains were verified.
This UI-only release required no maintenance, migrations or permission changes.
Both databases retain 159 applied migrations with none pending.

Authenticated Ewissen read-only smoke passed five views, local selected/cropped
thumbnail checks, immediate 12 MB rejection and disabled-upload checks. Desktop
and mobile captures were inspected. Existing configuration matches the baseline;
no production uploads or business changes were submitted. See
`P13S_UPLOAD_UI_PRODUCTION_RELEASE.md`. This supersedes the staging milestone's
pending-production status below.

## P13S upload selection, thumbnails and progress — staging verified (2026-11-17)

The shared file picker now immediately rejects empty or over-limit selections,
reports their size and allowed maximum, and clears the consumer's selected File.
Valid images show a bounded local thumbnail that updates to the crop. Blob URLs
are revoked on replacement/unmount; older previews cannot appear for a newer File.
KYC now uses real browser PUT progress events and displays server validation as a
separate stage. Failure clears progress and retains existing pending-upload
recovery. Upload limits, permissions, storage bytes and finalization are unchanged;
there is no migration or extra stored original/thumbnail.

Production build, TypeScript, lint and whitespace checks passed. The focused run
passed 67 native checks and all 10 browser flows, including size boundaries, stale
selection prevention, thumbnails, transfer/validation phases, failures/retry,
PDF/JPEG/PNG handling, independent review and existing deletion regressions.
Desktop/mobile error and progress captures were inspected. Evidence is under
`tmp/p13s-file-validation/` and
`tmp/industry-release/ls-erp-sales-orders-2dfc7750dc49.log`.
Source `1df9098f72167999a52e0bb20392b86483772dc4` is READY on staging deployment
`dpl_2xBEKgcbkyfFZrDT6uEznp2JvwxF`. Both hosted acceptance tests passed, including
the six image/crop/progress/duplicate/review steps and unused-upload replacement
protection. The mobile hosted progress/thumbnail capture was inspected. Staging
still has 159 migrations with none pending; this change requires no database or
storage configuration change. Evidence is in `tmp/p13s-file-validation/staging.log`,
`tmp/r9-staging/test-results.json` and `test-results/staging-access/`.

This was committed locally and deployed directly to staging. No Git push or
production deployment was performed. Production remains at source `a18efb1`,
deployment `dpl_98p1BDEBFTE6Qb4vTzkJKdA7UNZb`; its alias was rechecked after
acceptance. Tests used owned synthetic staging tenants and normal APIs, with no
hosted seed/reset or real customer changes. Shared behavior is documented in
`P13S_IMAGE_PREPARATION.md`.

## P13S unused upload removal — production released (2026-11-17)

GitHub main/staging and both hosted environments now use source `a18efb1`.
Production `dpl_98p1BDEBFTE6Qb4vTzkJKdA7UNZb` and staging
`dpl_9qJF6Fufxu6eFFyUpfFm6oC7DLqy` are READY, with all 159 migrations applied.
Fresh encrypted backup `87e36e699c12` restored and passed forced rollback, upgrade
and nine-actor access checks. All 44,014 existing rows and security were preserved;
all six stored objects matched the backup byte-for-byte. Access is reopened.

Authenticated Ewissen read-only smoke passed five views, queue and unused-file
eligibility/control checks. Profiles, modules and verification settings match the
pre-release baseline. No production customer files were deleted or test business
data created. See `P13S_UNUSED_UPLOAD_PRODUCTION_RELEASE.md`. This supersedes the
pending-production status in the staging milestone below.

## P13S unused upload removal — staging verified (2026-11-17)

Internal tenant administrators can remove unused verification uploads, including
the last original, without changing retention. Any saved submission selection,
preservation hold, accepted transaction proof or active duplicate-keeper reference
blocks removal. The existing audited disposal/recovery lifecycle is reused.
Migration 159 preserves existing records and native functions; no grants or tenant
configuration are changed. See `P13S_UNUSED_UPLOAD_REMOVAL.md`.

Production build, TypeScript, targeted lint and whitespace checks passed. The final
focused run passed 73 native checks and all five browser flows, including existing
duplicate, retention, queue/history and independent-review regressions. Desktop
and mobile confirmation captures were inspected. Earlier failures were corrected
test fixtures/assertions, not relaxed application protections. Evidence is under
`tmp/p13s-unused/` and `tmp/industry-release/ls-erp-sales-orders-27c98fccb3b7.log`.
Source `dc68fdd80c3eea6d2957cf405031a7002b106500` is READY on staging deployment
`dpl_B2AHFCbusbmAjr1T19yiamvcmNjR`, with all 159 migrations applied. Both hosted
acceptance tests passed: unused-file confirmation/cancellation, last-file removal,
replacement and independent approval, plus six crop/duplicate/review regression
steps. Desktop/mobile hosted captures were inspected. Tests used two synthetic
staging tenants and real separate private storage; no hosted seed/reset was run.
The Playwright report and `.last-run.json` confirm zero failures; PowerShell's
wrapper exit 1 came from a harmless native stderr colour warning.

Evidence: `tmp/p13s-unused/staging.log`, `tmp/r9-staging/test-results.json`, private
progress receipts under `tmp/p13s-staging/`, and `test-results/staging-access/`.
Production deployment `dpl_9VhiJHzwchNid3PrTjhcdLYyrz7R` remains unchanged and
production still has 158 migrations. No Git push, production deployment, live
permission change or customer upload deletion occurred. Production release and
removal of the earlier customer images remain separate follow-up work.

## P13S image preparation and duplicate removal — production released (2026-11-17)

GitHub main/staging and both hosted environments now use source `33bdbe1`.
Production `dpl_9VhiJHzwchNid3PrTjhcdLYyrz7R` and staging
`dpl_94ExzhbhNRY5e5mzhMVbH6iC2i2p` are READY. Both databases have all 158
migrations applied. The final encrypted backup `de779e44638d` restored and passed
forced rollback, upgrade and nine-actor access checks. Live preservation checks
kept existing records and security unchanged; runtime access is reopened.

Ewissen authenticated read-only smoke passed five views and the queue API. The
unsaved crop dialog passed desktop/mobile inspection without uploading. Profiles,
modules and verification settings are unchanged. No test business data or automatic
file deletion occurred. See `P13S_IMAGE_PRODUCTION_RELEASE.md` for maintenance,
recovery, initial check restriction and final evidence. This supersedes earlier
pending-production status below.

## P13S image preparation and duplicate removal — staging verified (2026-11-17)

Source `4a94758b8edb6016b5185d4eecadd479cfd3d3d9` was committed locally and
deployed only to staging (`dpl_Gd2HdJ4aLupfxFtZhpJpmhFYezsM`). All 158 staging
migrations are applied. Both hosted acceptance scenarios passed: six named image/
duplicate/review steps against real private storage, plus the combined booking,
document, checkpoint and collections regression. Desktop/mobile captures were
inspected; TypeScript, targeted ESLint and whitespace checks passed. Initial test
assertion/locator errors were corrected; no application changes were required.

Only synthetic staging tenants were used. Two completed tenants remain available;
two incomplete runs were suspended without erasing audit or accepted evidence.
Production remains on its prior deployment with 157 applied migrations. No Git
push, production migration/deployment, customer upload deletion or production
permission change was performed. See `P13S_IMAGE_STAGING_ACCEPTANCE.md` for exact
coverage, limitations and private local evidence locations. This milestone
supersedes the earlier local-only/pending-hosted status below.

## P13S shared image preparation — local acceptance (2026-11-17)

KYC selection now uses a shared optional browser image editor: crop, quarter-turn
rotation, reset, Cancel and Use original. PDFs and unedited files keep their exact
bytes. Only Upload evidence reserves/uploads the confirmed File through the existing
private-storage validation. Accepted evidence is never edited. The shared picker
accepts per-consumer limits and an optional fixed ratio; other modules are ready
to integrate it but their upload screens are unchanged.

The lazy-loaded ISC-licensed cropper has bounded input dimensions and a small
working preview. Export reads the original decoded bitmap at natural resolution,
preserving PNG transparency and applying phone orientation. Invalid/over-limit
output cannot replace the selection; local resources and unfinished async work
are discarded on close/unmount. No server endpoint, schema, permission or tenant
setting was added. See `P13S_IMAGE_PREPARATION.md`.

All 54 focused automated checks passed, including eight preparation checks. All
eight final real browser flows passed against the completed production build;
high-resolution cropping, exact stored checksum/size, PNG alpha, JPEG orientation,
cancel/original/PDF handling, output limits and upload/review/disposal regressions
were exercised. Targeted ESLint and whitespace checks passed; desktop/mobile
captures were inspected. Evidence is in `tmp/p13s-crop-final-tests.log`,
`tmp/p13s-crop-final-browser.log`, `tmp/p13s-crop-build.log` and
`tmp/industry-release/ls-erp-sales-orders-69dd83e53e93.log`.
Nothing was pushed/deployed; hosted customer files and settings remain unchanged.
The earlier duplicate-removal migration 158 remains a separate pending change.

## P13S accidental duplicate upload removal — local acceptance (2026-11-17)

Tenant administrators can remove an exact, unsubmitted verification duplicate
through the existing audited disposal/reconciliation flow. An older matching
original in the same customer and document category is preserved. Native checks
block saved target references, holds, transaction proofs and conflicting keeper
removal. Storage integrity is checked for both files. No retention change or
collector deletion grant is introduced. The panel refreshes after new uploads.

Migration 158 (`20261117000100_verification_duplicate_removal`) adds disposal
purpose and a same-case keeper reference; no uploads are automatically removed.
Apply it before deploying. See `P13S_VERIFICATION_DUPLICATES.md`.

The full disposable suite passed 192 checks. Final focused disposal/checkpoint/
recovery rerun passed 62 checks (overlap), with both real browser disposal flows
passing after the refresh change. The eight other verification/browser results
from the broader run remain valid (one overlaps the focused run). Final production
build, Prisma generation, targeted ESLint and whitespace checks passed. Desktop
and mobile duplicate confirmation captures were inspected. No production
migration, deployment, upload deletion or retention change was performed.

## P13S Ewissen verification setup applied (2026-11-17)

At the user's instruction, Customer Verification is Allowed/Enabled for Ewissen.
Requirements version 1 requires Tax identification proof and Identity/address
evidence for individual customers and additional customers. The user selected
Soniya for collection and Anil for review. KYC Collector was added to Soniya's
Booking & Collections profile set with explicit KYC operation scopes. Other rule
entries and her office policy were read back and preserved. Anil's existing ADMIN
access provides review/approval. Soniya has no KYC review or private file-download
grant. Transaction checkpoints remain at their unpublished Off defaults.

Authenticated production API readbacks and an inspected publication capture
verify setup. The private bucket configuration was checked read-only. No real
customer workflow was exercised during setup. Queue/history code `ba1e5ae`
still awaits hosted deployment. See `P13S_VERIFICATION_ACTIVATION.md`.

## P13S verification queue and full history — local acceptance (2026-11-17)

Contacts now provides a permission-gated verification review queue with literal
customer search, type/role filters and bounded pagination. It lists the latest
undecided submission per customer and participant role, applying native customer
visibility before counts and resolving each page through canonical directory Read
scopes. The exact revision opens through the existing independent review service
with global case-version and per-role freshness checks.

Facts and review now lazy-loads paginated revision history beyond the latest ten.
Older facts, original policy labels, selected evidence and decisions are available
for read-only inspection with fresh source/evidence authorization. The shared
history panel preserves open collection drafts. No migration is required.

All 181 regression checks, twelve focused access/query checks (with overlap), an
isolated production build and all eight browser flows passed. Queue desktop/mobile
and historical-revision screenshots were inspected. This is a local development
checkpoint awaiting hosted release acceptance. Client setup remains deferred.
See `P13S_VERIFICATION_QUEUE_HISTORY.md` for behavior and evidence.

## P13S activation/checklist UI production release verified (2026-11-16)

Vercel access was restored on Pro. Application commit `c107e74` is pushed to both
main and staging. Staging is READY at `dpl_5YsSHbqJTQnVDi1AB8gqZfG5Dsoh`;
production is READY at `dpl_9XnpZcX8pUHGkevgz3khsVcZxBCz`, with all three
production aliases verified. Both builds verified 157 migrations with zero new
ones applied. The isolated hosted staging activation/preview/revocation check
passed without publishing requirements. Desktop/mobile captures were inspected.

An authenticated read-only production smoke verified unchanged module flags and
all four access profiles, both KYC profiles unassigned, KYC still inactive and
policy access still gated until activation. No production business writes were
attempted. Client staff assignment, activation and requirement publication remain
separate configuration steps. See `P13S_VERIFICATION_ACTIVATION.md`.

## P13S simple individual verification checklist — step 2 local (2026-11-16)

The administrator can prepare an optional two-category individual checklist on a
new, empty, unpublished requirements screen. Tax identification proof and
Identity/address evidence apply separately to customers and co-applicants. It is
an editable draft, with no global defaults, government-verification claim,
company-buyer requirements, invented private fact/expiry or automatic publication.
Existing choices, drafts and reader access are preserved. Six contract checks,
five UI scenarios and real local Storage acceptance for both participant roles
passed; TypeScript/lint, an isolated production build and inspected desktop/mobile
captures support the result.
Ewissen publication/activation remains pending, with no staff assignment or
transaction-checkpoint change. See `P13S_VERIFICATION_ACTIVATION.md`.

## P13S verification activation controls — step 1 (2026-11-16)

Customer Verification is now included in the shared CRM and sales module-settings
group, exposing the existing platform allowance and tenant activation controls.
The disable/remove dialog explains that Required transaction checkpoints still
apply. Activation, permissions and requirement publication remain separate; no
server activation semantics, schema, grants or existing tenant data are changed.

Seven local browser scenarios, 18 focused checks, TypeScript, lint and an isolated
production build passed. Desktop/mobile captures were inspected. Coverage now
requires every registered module to appear once across the settings groups.
Code is pushed to staging at `98961ff`, but Vercel rejected the deployment request
with HTTP 402: the team is blocked for exceeding fair-use limits. Hosted acceptance
has not run and no synthetic tenant was created. Existing staging and production
deployment aliases and main remain unchanged. See `P13S_VERIFICATION_ACTIVATION.md`
for the prepared acceptance flow and evidence. Production activation and deployment
are separate from this staging increment.

## P13S production release verified (2026-11-11)

Production is READY at `816b25f` (`dpl_5BnhvyjdS9Lg1YGBMZgrBzsN8NzQ`), with all
three production aliases verified and normal runtime access reopened. A fresh
encrypted frozen-state backup restored and upgraded successfully before cutover.
Seven migrations applied (157 total); all 40,525 baseline rows across 167 tables
were preserved and 13 added tables were empty with forced RLS.

Soniya's reviewed central Booking & Collections update was applied atomically via
the versioned access service, with the two expected audit events. Her 41 permissions
include bounded CP selection/correction; existing relevant action scopes now cover
All accessible sales while retaining office and Restricted boundaries. Other users
and business records were preserved. Native runtime checks and an authenticated,
read-only five-view desktop/mobile production smoke passed; screenshots were
inspected. No test business records or outbound emails were created.

Private verification storage is provisioned, but Ewissen KYC remains inactive.
Requirements, independent reviewer/collector setup, module-settings UI registration
and staged UI activation verification remain separate work. See
`P13S_PRODUCTION_RELEASE.md` for evidence, limits and activation prerequisites.

## P13S copied-pilot recovery and access rehearsal passed (2026-11-11)

A fresh encrypted production application/storage backup restored exactly into an
isolated local Docker network without published ports. Owners, ACLs and
password-free role memberships matched. Seven migrations passed forced rollback
and reapplication: all 40,521 baseline rows across 167 tables were preserved,
13 added forced-RLS tables were empty, and all eight internal actors retained
their exact readable-record populations. Four storage objects and both saved asset
references were verified. Rehearsal containers/networks were removed afterwards.

Soniya's central Booking & Collections proposal also passed through the normal
audited access service on the local copy, including stale-version and non-admin
rejections, two expected audit events, unchanged other users/business records and
no KYC/directory/refund grants. A second scenario simulated the maintenance runtime
block and verified restoration of that local state. Production remains unchanged.
See `P13S_PRODUCTION_READINESS.md` for evidence and recovery limits. Final cutover
still needs an agreed maintenance window and a fresh frozen-state backup.

## P13S production preflight and central collections proposal (2026-11-11)

Read-only checks verified production at the unchanged 150-migration baseline,
including the retained historical rollback, and the READY staging application at
`ccb486a`. Seven pinned migrations remain pending in production. Soniya's existing
Booking & Collections profile is assigned only to her. The user selected all
Ewissen sales for central accounts; a version-bound proposal adds four CP actions
and broadens only her existing relevant action scopes to All accessible records.
Normal schemas and effective rules passed validation. Office and Restricted
boundaries remain; no KYC/admin authority or other-user changes are proposed.

Production permissions, modules, data, storage and deployment remain unchanged.
The private verification bucket needs provisioning before KYC uploads. Fresh pilot
backup/restore/upgrade rehearsal, agreed cutover and explicit KYC activation remain
separate required work. See `P13S_PRODUCTION_READINESS.md` for the concrete proposal
and release boundaries.

## P13S hosted combined acceptance passed (2026-11-11)

Staging application `ccb486a` deployed successfully; seven migrations applied
(157 total). Exact pre/post-migration row hashes preserved all 166 existing
staging tables. Thirteen added tables were empty with forced RLS and no existing
tenant KYC activation. An encrypted staging backup was verified before deployment.
The complete public-API/browser workflow passed in an isolated synthetic tenant,
including delegated CP correction, independent multi-applicant review, Required
checkpoints, generic allocation, archived PDFs, revocation and partial payment /
receipt. Real Estate stayed disabled. Desktop/mobile captures were inspected.
A hard-coded test date was replaced with the application-suggested tenant business
date; application validation remains unchanged. The corrected local run also passed.
See `P13S_ACCEPTANCE.md` for evidence, QA residue and release boundaries.
Production alias/history are unchanged: 150 migrations, zero P13S migrations.
No Ewissen profile/module/requirements/transaction changes were made.

## P13S combined acceptance preparation (2026-11-11)

A shared public-API/browser workflow now spans delegated CP selection/correction
after Won, frozen quotation/order snapshots, two independently verified applicants,
Required checkpoints, generic unit allocation, real PDF archiving, later approval
revocation, historical PDF identity, idempotent partial payment and receipt issuance.
It passed locally with Real Estate disabled; desktop/mobile captures were inspected.
Three CP/private-storage/disposal transport regressions, TypeScript and lint passed.
The hosted test provisions only a fresh synthetic staging tenant and verifies its
source SHA, project/alias and unchanged production deployment. No local database
fixture/reset helper runs against hosted data. See `P13S_ACCEPTANCE.md`.

## P13S controlled original disposal - local implementation (2026-11-11)

Administrative retention review now supports explicit preview, private reason and
confirmation for expired, unreferenced accepted originals. Durable requests first
quarantine the file. Only pending requests can be cancelled; irreversible removal
and uncertain storage outcomes require versioned reconciliation. Native holds,
submission-selection and transaction-proof guards prevent preservation races.
Integrity mismatch, denied/unknown storage states and authority loss fail closed.
Completed disposal removes the active original and scrubs its name/size/checksum,
while retaining a minimal tombstone and immutable private attempt history.

Recovery checks reject unsettled removals and manifests that would restore a
completed original; operators must apply the current disposal ledger to older
backups. Backups retain their own expiry. No automatic purge or pilot-data cleanup
was run. Two new empty forced-RLS tables are added with no activation or access
backfill. Forced rollback/reapply preserved all 177 preceding tables exactly.
See `P13S_VERIFICATION_DISPOSAL.md` for authority, lifecycle and recovery limits.

The production build, TypeScript and seven production-build browser flows passed.
Desktop/mobile confirmation and completion captures were inspected. The main
verification suite passed 176 checks; a subsequent 31-case disposal/checkpoint run
also passed, including one additional irreversible-acceptance conflict scenario.
Hosted staging acceptance and production rollout remain separate work; nothing
was pushed, deployed or activated for Ewissen.


Additional sales-order/catalog/reservation/order-document regression: 53 checks
passed (`tmp/p13s-partner/disposal-orders-regression.log`). Combined distinct
automated coverage is 230 checks (177 verification/resource/recovery/CP checks
including the additional checkpoint scenario, plus 53 sales-order regressions),
with seven browser flows. TypeScript, targeted ESLint and whitespace checks passed.

## P13S retention review and preservation holds - local implementation (2026-11-11)

Customer verification settings now include previewed, versioned retention periods,
defaulting to indefinite. Customer/account Verification has a separate Retention
and holds tab. Private, reasoned, immutable hold/release events use distinct
Create/Cancel permissions and canonical customer scope; internal custodians can be
delegated without evidence download or reviewer authority. Mobile subtabs scroll
within their panel, retain drafts across switches and clear on customer change.

Administrative, bounded retention review uses database time and prioritises holds,
accepted transaction references and any saved submission over finite periods.
Review batches file decisions into one database request. Native projections deny
non-admin/private-evidence access; general audit omits private reasons. Neither
policy publication nor hold release erases facts/files or changes verification,
payments or archived documents. Existing accepted originals remain protected.

The new migration adds two empty forced-RLS tables, with no activation, access
backfill or existing record changes. Forced rollback/reapply preserves all 175
preceding business tables. See `P13S_VERIFICATION_RETENTION.md` for semantics,
permissions, tests and remaining controlled-disposal work. No automatic purge or
deletion endpoint is provided. All work remains local; no Ewissen/hosted mutation
or deployment accompanies this milestone.

Final validation: 162 automated checks, six production-build browser flows,
TypeScript, targeted lint, whitespace and build passed. Desktop/mobile captures
were inspected; clipped mobile subtabs and panel nesting were corrected and
retested. No accepted evidence was erased by retention review.

## P13S participant verification and transaction checkpoints - local implementation (2026-11-11)

Opportunities and sales orders now have a permission-gated, status-only Verification
tab for every selected participant role. Orders use frozen quotation participants;
current CRM edits do not replace them. Private facts, files and reviewer identities
remain separately protected. Business customers and representatives are supported
without Real Estate activation.

Administrators can preview and publish versioned Off/Warn/Required checks for order
confirmation, unit allocation and new order-document issuance. Defaults remain Off.
Native actions enforce Required atomically and mint immutable acceptance proofs for
Warn/Required. Each role uses its own latest submission/current policy and database
clock validity. Module disablement cannot bypass previously Required checks.

Issued PDF retrieval, idempotent completed requests and payment recording remain
available. Document preparation binds verification state and rechecks after storage;
changed approval/settings/expiry invalidate stale issuance and clean unused uploads.
The migration adds two empty forced-RLS tables and deliberately updates the review
guard to evaluate latest revisions per role; no older migration is edited.

203 automated checks and five production-build browser flows passed, alongside
build, TypeScript, targeted lint and whitespace. Desktop/mobile settings and
participant captures were inspected. Historical forced rollback/reapply preserved
all 173 preceding tables exactly. Catalog/reservation writers now share ordered
tenant coordination; repeated concurrent hold/edit attempts return one winner and
a normal conflict. No production fixture fallback was added.

See `P13S_VERIFICATION_CHECKPOINTS.md` for the access contract, action matrix and
verification evidence. Retention/holds and operational review queues remain later
work. Everything remains local: no hosted deployment, tenant activation, access
profile change or Ewissen data mutation.

## P13S private submissions and independent review - local implementation (2026-11-11)

Customer/account Verification now has Evidence and Facts and review subtabs.
Typed private facts and selected accepted originals are frozen into immutable,
sequential submissions with their exact role/policy. Corrections require a reason
and new revision. Deferred native validation and same-case composite foreign keys
enforce complete selections; files cannot be added to a revision after commit.

Explicit independent reviewers can approve, request corrections and revoke with
separate capabilities. Submitters and selected evidence uploaders/finalisers cannot
approve, including administrators. Decisions are append-only; validity uses database
time. New revisions, expiry, revocation and policy changes never revive an older
approval. Ordinary case readers receive no private facts/history or inferred verdict.
General audit carries identifiers/counts/states only. Drafts survive subtab switches.

The migration adds three empty native forced-RLS tables. Historical rehearsal passed
107 checks, with forced rollback and exact preservation of all 170 preceding tables.
123 distinct automated checks and four production-build browser flows passed;
desktop/mobile captures were inspected. Build, TypeScript, targeted lint and
whitespace passed. See `P13S_VERIFICATION_REVIEW.md` for evidence and access rules.

Everything remains local: no hosted deployment, module activation, profile grant
or client data change. Participant summaries, configurable transaction checkpoints,
acceptance proofs and retention/hold controls remain pending; booking/payment flows
have no new KYC block.

## P13S private verification evidence - local implementation (2026-11-11)

Customer/account detail pages now have an activation- and permission-gated
Verification tab. Authorised collectors can start a case, select a configured
document type, upload an original PDF/JPEG/PNG (up to 5 MiB), retry finalisation
and cancel pending uploads. Accepted files stay immutable and awaiting review;
uploading never approves a customer, booking, document or payment.

The shared storage adapter uses a dedicated private tenant-verification bucket.
Authorised direct uploads avoid routing file bodies through Vercel. Server-side
validation checks actual content/size/structure and stores an exact checksum.
Fresh authorisation/policy/subject checks run after storage I/O. Upload metadata
and private evidence Read are separate capabilities; no existing grants change.
Pending files cannot be downloaded. Accepted download links require integrity,
fresh case/directory/evidence Read and minimal audit, then expire in 60 seconds.
Downloads preserve the ERP page; native errors do not expose sensitive row data
to general logs. Admin cleanup is bounded to expired unaccepted uploads, with a
three-hour delay beyond signed-upload validity and database expiration before I/O.

Migration `20261111000100_verification_private_evidence` adds an empty forced-RLS
evidence table. Rehearsal verified rollback and exact preservation of all 169
preceding tables, with no activation, grants or data backfill. Encrypted recovery
includes the private bucket and accepted database reference/checksum reconciliation.
See `P13S_PRIVATE_EVIDENCE.md` for verification and remaining scope. All changes
remain local; no hosted files, tenants, grants or production data were changed.

## P13S customer verification foundation - local implementation (2026-11-11)

Customer Verification now has a default-off module, separate policy/case grants,
a Settings > Customer verification page, previewed versioned policy publication
and typed tenant-bound person/business cases. Required facts/document types are
configured by subject and participant role, with bounded approval validity.
No specific government ID is mandatory. Policy history and case ownership are
immutable; concurrent starts reuse one case. Starting means In progress, not
Verified. A CIF, tax record or Won deal does not imply KYC approval.

Shared services use a canonical CRM source adapter. Application and native SQL
enforce current activation/grants, directory scope and Restricted sharing.
Collectors need not browse policy administration; a bounded helper exposes only
the current policy version. External logins remain excluded. General audit stores
IDs/versions/counts, without identity facts or private files.

Migration `20261110000200_customer_verification_foundation` adds two empty forced-RLS
tables without activation, grants or backfill. Historical rehearsal verified
forced rollback and exact preservation of all 167 preceding tables. Verification
covers 129 distinct automated checks; the 49-check migration runner is a subset.
Two native browser workflows passed; desktop/mobile screenshots were inspected.
See `P13S_VERIFICATION_FOUNDATION.md` for evidence and the remaining scope.

Private uploads, customer collection UI, submissions/review, expiry eligibility,
transaction gates and retention/recovery remain pending. Bookings, documents and
payments have no new KYC block. Hosted environments and Ewissen's data/profile
configuration remain unchanged; this milestone is local only.

## P13S delegated introducing partners - local implementation (2026-11-10)

The first workstream of `P13S_IMPLEMENTATION_PLAN.md` adds delegated introducing
partner selection and corrections. KYC has a separately verified local foundation;
private collection, review and transaction integration remain pending.
The shared relationship service uses the current tenant-bound introducer fields
as the canonical single-primary link, with a typed CRM source adapter and native
append-only `CrmPartnerLinkEvent` history. No dual current-link store is added.

`partnerChoices.read` exposes bounded active ID/name/code/type choices within
Own/Managed teams/All supervision limits. `partnerLinks.read/create/edit` controls
the new Partner / CP tab, linking and corrections alongside the source's existing
Read/Edit, office and Restricted-record boundaries. Saved additions/replacements/
removals require a reason and source version. External identities keep their own
creation attribution and cannot delegate/correct it. Directory administration
remains separate. No live profile is granted these actions automatically.

Native guards capture eligible evidence and history atomically. The correction
service acquires the tenant security row exclusively before the operational
mutex, then reads current authority. Concurrent corrections accept one version
and reject the stale request. Source conversion is immutable; later corrections
do not rewrite enquiries, confirmed orders, quotation revisions or issued PDFs.
Current reports reclassify partner attribution without changing overall totals.

Migration `20261110000100_delegated_partner_links` preserves the 166 prior tables
and existing attribution, with a forced-rollback rehearsal using populated CP
selections/conversion. Focused verification covers delegated operations, native
SQL denial, restricted/private sources, fresh grants, concurrency, mandatory
history/audit rollback, external login isolation and financial record integrity.
The CP implementation and release instructions are recorded in
`P13S_PARTNER_IMPLEMENTATION.md`. All test business writes use disposable local
data. Hosted staging/production, live users and Ewissen's data remain unchanged.

## P13S editor typography (2026-11-07)

Template settings are organised into Content, Company, PDF style and Printing.
Digital logo/watermark controls are labelled Branding; physical letterhead
availability and reserved space live only under Printing, independently of custom
appearance. Main tabs use a two-column layout on small screens. Preview actions
are grouped separately from refresh/publication actions, without an extra nested
publication card. Draft persistence, fresh review, disabled/read-only controls,
publication versions and download variants retain their existing behaviour.
All 35 component-browser checks passed; the final mobile tab adjustment passed
three focused browser workflows. Desktop/mobile captures were inspected, and
TypeScript, targeted lint and whitespace checks passed. This UI follow-up changes
no PDF rendering, business permissions, data or migrations and does not publish
templates automatically.

Company document templates can inherit company letterhead defaults, enable their
own reserved header/footer space, or explicitly disable print copies. The same
company may therefore use different choices for booking letters, receipts and
commercial invoices. Staff choose digital or preprinted-letterhead copies at
preview/download, using one frozen archived PDF. Template footer inheritance is
independent of company address/contact/signatory defaults. Published versions,
issued files and approved statutory print/signature controls remain protected.

PDF styling is manual: Standard/Letter/Compact shortcut buttons and their
preset-definition code have been removed. Saved appearance values and issued
PDFs remain intact; no data migration or stored preset lookup is needed.

PDF style now exposes only two document-wide spacing settings: Line height and
Space after. Selected-text spacing, the document-spacing toolbar row and reset
spacing action have been removed. Explicit PDF-style values govern all editable
headings/paragraphs, generated sections, terms, table text and the sign-off.
Stored block spacing remains intact for historical layouts; an explicit global
value takes precedence in both the editor and PDF. Unset values preserve existing
rendering. Table padding and protected footer/page-number spacing stay separate.
Enter creates a paragraph with space after, Shift+Enter adds a line within the
paragraph, and intentionally blank paragraphs stay visible even at zero gap.

The shared company-document and quotation editor offers Normal text and
Heading 1-6. The title is now a field inside the editable body and uses this same
menu and text alignment; there is no separate title-style/size/alignment control.
The title value stays linked to document metadata. Its explicit inline marker
prevents a duplicate automatic header; leading titles stay above reference/date,
and moved titles respect body order. Only registered title fields may carry this
marker. Existing unmarked layouts and old field usage retain their original
rendering. Opening an editor creates an unsaved view, never a stored rewrite.

Numeric line height and space after remain bounded, shared controls. Existing
saved title sizes and spacing presets remain authoritative for unchanged PDFs.
H1-H3 keep their original PDF geometry; H4-H6 extend the same scale. Zero points
after a block survives resolution and rendering; line height is a validated 1-3
multiplier and space after is 0-48 pt.

The controls and renderer are shared by document providers and custom quotations.
No business data migration, template publication or issued-file rewrite is part
of this change. Hosted release verification must confirm the deployed Git source,
the template settings UI and preservation of saved template versions/content.

Local verification passed: 48 unit/PDF checks, all 31 component-browser checks
and six native browser workflows using a disposable synthetic database. These
cover PDF-style-only spacing, bounds/clearing, global precedence over retained
block values, Enter/Shift+Enter and blank paragraphs, publication/reload, quotation
revision immutability, issued-document replacement, property allocation rules,
receipts/refunds and digital/letterhead archives. Desktop/mobile editor and PDF
style captures plus the generated spacing PDF were visually inspected. Production
build (including TypeScript), targeted lint and whitespace checks passed. No new
migration, hosted data write, automatic publication, push or deployment occurred.
The manual-only follow-up removed all three appearance preset buttons, their
application handler and the exported preset definitions. Existing scalar styles
continue to render normally. Targeted verification passed: 21 appearance and
quotation PDF/unit checks, three browser flows covering manual settings,
publication, spacing and read-only access, final TypeScript and lint. Desktop
and mobile manual-style captures were inspected. No migration or hosted write.

The per-template letterhead follow-up passed 52 unit/PDF checks, all 34
component-browser checks and seven distinct native browser workflows against a
disposable synthetic database. Six existing workflows passed in the full native
run; the new workflow passed separately after correcting its test to inspect the
synthetic storage redirect instead of following a deliberately nonexistent host.
Coverage includes independent template/company choices, custom footer inheritance,
preview/publication/reload, bounds, read-only access, statutory-control rejection,
and byte-identical issued print copies after template/company changes. Digital and
preprinted-letterhead PDF pages were visually inspected: body positions and page
breaks match while company branding/footer are removed from the print copy.
Production build, TypeScript, targeted lint and whitespace checks passed. No new
migration, hosted business write, push or deployment occurred.



## P13R readable access-profile names (2026-11-06)

Migration 20261106000200_readable_access_profile_names replaces exact generated
`Account access <tenant hash>` labels with `Existing business access`. Custom names
are preserved. A tenant that already uses the friendly name gets a numeric suffix
on the generated profile, without merging users or grants. IDs, permissions,
modules, archive state, assignments and record limits stay unchanged. Profile
versions advance to reject stale open editors. This is a persisted data rename;
there is no runtime display override or historical migration rewrite.

The access-profile list consistently uses Profile, Profile status, Active profiles,
Archived profiles and Loading profiles. Staff/Manager account roles retain their
existing meaning. The disposable migration helper verifies six fixture cases,
forced rollback, repeat application, collision handling, custom-name preservation
and exact preservation of 165 other tables plus policies/functions. It is included
in the normal migration rehearsal runner.

The local demo received migration 150 through the guarded workflow. Its profiles
already have custom names, so zero local labels changed; before/after checks
preserved permissions, assignments, scopes, users, opportunities, quotations and
orders. The profile list was inspected on desktop/mobile with no business writes.
The existing browser workflow for profile creation, user creation, composition,
assignment and record limits passed against the production build and disposable
database. Full build/TypeScript, targeted lint, syntax and whitespace checks
passed. Hosted environments remain unchanged pending the controlled release.

## P13Q shared customer/business address book (2026-11-06)

Contacts and business accounts have an Addresses tab for named correspondence,
billing and delivery/site addresses. Purposes can share an entry, with independent
defaults per owner. The shared address service uses CRM's canonical owner Read,
Edit and Archive authority. Parent locks serialize changes/default transfers;
optimistic versions, unique defaults, immutable ownership, tenant composite FKs,
forced inherited RLS and atomic audit protect the child records. Entries archive
rather than delete. Directory selectors are lazy, owner-bound and paginated.

New opportunities and genuinely new participants copy permitted defaults once.
The profile address remains a contact's base correspondence; business buyers
never infer their linked person's address, even when person/business IDs match.
Existing saved CIF rows and explicit blanks remain authoritative. Uninitialized
sources offer draft-only suggestions without a read-time write or data backfill.

The CIF editor separates Correspondence, Billing and Delivery/site into tabs.
Selections check current owner, purpose and address version. Manual changes
detach the selected reference for that purpose. Accepted transaction copies and
references survive directory archive/revocation; two opportunities can keep
different addresses for the same customer. Closing a picker ignores late detail
responses. Validation opens the relevant edit tab. Navigation tabs no longer infer
action icons from labels such as Addresses.

Quotation revisions/orders retain all accepted purposes. Standard quotations can
print their separate address copies; shared optional dynamic sections support
custom quotations, company letters, receipts and commercial invoices/credits.
Rendering uses saved facts only. Approved statutory tax identities, signature
controls, existing layouts and issued archives keep their existing contracts.
See [ADDRESS_BOOK.md](ADDRESS_BOOK.md) for usage.

Migration 20261106000100_party_address_book is additive. A forced failure/rollback
and successful apply preserved all 165 preceding tables, policies and functions.
The local demo received it through the guarded migration workflow (149 applied).
Before/after record counts and the user's test opportunity row hash match; the
new book is empty. Local browser inspection performed zero business writes.
No test entries were added to the demo or production tenant.

Verification: 59 unit/PDF checks, 113 native database regressions and six real
application browser workflows passed across focused runs. Coverage includes
concurrent default transfer, archive/restore, stale versions, directory and source
permission loss, Restricted sharing RLS, cross-tenant/owner rejection, audit
rollback, person/business identity separation, immutable quotation/order copies,
picker cancellation, mobile UI and receipt/invoice regressions. Desktop/mobile
screenshots and all pages of two synthetic address PDFs were inspected. Build,
TypeScript, targeted lint and whitespace checks passed. The migration helper and
address tests are included in the existing participant regression runner.
Implementation and demo migration are local; staging/production are unchanged.

## P13P initial customer correspondence (2026-11-06)

Enquiry conversion and direct opportunity creation now copy permitted contact
correspondence into a transaction snapshot. Adding a new person uses that
person's permitted details; participant reorder and later directory changes
never refresh saved correspondence. Saved rows, including deliberately blank
values, remain authoritative. Business addresses are not inferred from a person.

Existing sources without saved correspondence offer prefilled edit drafts for
review and explicit Save. Read and Cancel perform no business writes. Current
contact permission, record sharing and source Edit authority govern suggested
defaults; source access does not grant directory access. Existing version,
configuration and audit protections remain in effect.

This is shared participant functionality with a CRM directory adapter, independent
of industry. Existing quotation/order snapshots and issued files remain fixed.
No migration, backfill, new dependency or production data change is required.

Local verification: 23 unit checks, 61 native participant/quotation/document checks
and five application browser workflows passed, including the focused prefill
save/cancel/reload case. Pipeline fixtures, unordered default assertions and
Customers-tab navigation were aligned with current contracts. Build/TypeScript,
targeted lint and whitespace checks passed. The user's existing local test
opportunity was inspected without saving changes; desktop/mobile prefilled
drafts were visually reviewed. Hosted environments are unchanged by this fix.

## P13O compact document editor toolbar (2026-11-06)

The shared company-template and quotation layout editor uses two compact icon
rows attached to the document canvas. History, text styles, alignment, lists,
spacing and insertion actions are grouped with separators. Accessible names,
keyboard/hover tooltips and selected-state indicators identify each action.
The existing commands, dynamic-content panel, draft review and publication
workflow are retained; no content schema, PDF output or saved data is changed.

All 26 existing editor/company browser scenarios passed. Additional visual checks
covered light/dark themes, keyboard tooltips, retained text selection, active
states and viewport containment from 320 to 1536 pixels. TypeScript, targeted
lint and whitespace checks passed. No dependency or migration is required.

## P13N digital and preprinted letterhead PDFs (2026-11-06)

Companies and offices > Company > Letterhead printing can enable physical
letterhead and set reserved header/footer space. Company template samples and
prepared order/receipt/commercial invoice documents expose both output modes.
One issue creates one reference and one archived digital file. The print action
derives an unbranded copy from those exact archived bytes, preserving body
coordinates, pages, links and document identity without reading live source or
branding data. Its archive size and SHA-256 are verified before transformation.

Settings are opt-in and frozen when preparing the document. Existing digital
layouts and issued PDFs remain unchanged; only versions issued with letterhead
enabled offer the print action. Reversed receipt and credited-original guards,
current module/export permissions, immutable replacements and company-version
fingerprints remain authoritative. Statutory print/signature controls are unchanged.
No migration, extra rendering dependency or second archived PDF is required.

Local verification: 45 unit/PDF/storage checks, 50 native order/receipt/invoice
checks, 26 editor/company browser checks and five application browser workflows
passed. Frozen print downloads, default PDFs, header-space errors, archive size/
hash validation, export/tenant boundaries and historical acknowledgements were
covered. An initial foreign-tenant expectation and cache-header assertion were
aligned with existing module/no-store behavior; the final native suites passed.
Build/TypeScript, targeted lint and whitespace checks passed. Digital/print PDF
pages and mobile forms were reviewed. Hosted staging evidence is recorded
separately; no production release or client-data configuration is part of this
increment.

## P13N unified document content (2026-11-05)

Standard formatting also provides bullets/numbered lists, paragraph and line
spacing, safe website/email links, superscript/subscript and clear formatting.
Paste keeps supported semantic styles and removes external fonts, colours,
images and unsupported markup. The editor and PDF engine share bounded styles;
links are literal addresses, never remote rendering inputs. Required source
sections remain outside lists, registered fields inside lists retain validation,
and lists have at most three levels within the existing 120-block/60 KB budget.
Defaults retain the previous PDF geometry. Existing issued files remain archived
bytes; no migration, additional dependency or saved-template rewrite is needed.

Standard-formatting verification: 39 unit/PDF checks, 47 native order/receipt/
invoice checks, 25 editor scenarios (24 in the main run plus the nested-list
check) and four application browser flows passed. The selected-source clearing
and nesting checks also passed together on focused recheck. Build/TypeScript,
targeted lint and whitespace checks passed; desktop, mobile and two-page PDF
screenshots were reviewed. Hosted staging evidence is recorded separately;
production and Ewissen's saved templates/unpublished browser draft stay unchanged.

Company document templates combine title, wording and layout in one Content tab.
Existing opening/terms tokens expand into editable literal text in the client
view, preserving marks, newlines and alignment without any stored rewrite or
publication. Retained plain wording seeds an explicitly confirmed starter reset;
the current rich body controls printed wording. Preview/publication remain
explicit and old issued PDFs remain archived bytes.

The installed open-source editor now exposes underline, undo/redo and horizontal
separators alongside existing text, heading, alignment, tag and section tools.
The bounded shared layout schema and PDF renderer support underlined runs and
rules without arbitrary HTML/CSS, extra fonts, paid plugins or external rendering.
Custom page breaks retain parsing priority. These controls are shared with
quotation layouts; required sections, accepted values and access checks remain
unchanged. No database migration or tenant-specific override is introduced.

Local validation: 37 unit/PDF/layout checks, 47 native order/receipt/invoice
checks and four real application browser workflows passed. Twenty editor browser
scenarios passed across the main run and focused selection recheck. Rendered
PDF and desktop/mobile editor screenshots were inspected. Staging deployment
and hosted preservation checks are recorded separately.
Production and Ewissen's published template/unpublished browser draft remain
outside this implementation rollout.

## P13M document field panel (2026-11-05)

The shared rich-text editor now has a searchable, grouped insertion panel rather
than separate field/section dropdowns. It retains cursor/selection through search
and keyboard insertion, supports fixed labels and marked dynamic tokens, and
keeps paragraph, alignment and page-break tools. Desktop uses a side panel;
mobile stacks a bounded panel above the editor. Preview and publication remain
explicit, and read-only access retains inspection without insertion.

Real Estate provides project/phase, unit code/name, area/unit and location scalar
fields from authorised accepted evidence. Its required property section may be
replaced only by the complete individual-field set. Scalar fields require one
unit; multiple units fail clearly and use the repeating section instead. Accepted
customers, payments, calculations and independent Read checks remain authoritative.
The shared document contract carries provider-owned values for orders, receipts
and commercial invoices/credits, without placing industry rules in the renderer.

Regression verification includes the native quotation and order-document browser
workflows, generic order/property issuance and immutable archives, receipts and
commercial invoice/credit replacements, Unicode/long-table PDFs, independent
label/token marks, insertion after selected source blocks and draft-only previews.
All tests use synthetic local records or the isolated staging fixture; never the
pilot customer's live records.

Local checks: 34 unit/PDF/layout/quotation checks, 47 native order/receipt/invoice
checks, 17 synthetic editor browser scenarios and four real application browser
workflows passed. Desktop/mobile editor and PDF screenshots were inspected.

No migration or saved-template rewrite is required. Existing published layouts
and archived PDFs retain their behaviour. This work must be verified on staging
before any production release; Ewissen's unpublished browser draft must not be
published, discarded or overwritten as part of testing.

## P13L shared company document defaults (2026-11-05)

Document fields distinguish the accepted quotation booking date from the sales
order date and letter issue date. The booking starter uses `order.booking-date`;
`order.date` retains its original order-date meaning. Missing optional booking
dates print `Not supplied`. Existing tenant layouts require explicit versioned
publication to adopt the new field; issued snapshots and archived PDFs stay fixed.

Company administration now includes reusable document address, contact, website,
signatory caption, footer and bank instructions. The settings are company scoped
and apply across that company's projects. New quotation defaults derive the issuer
from the opportunity's saved office, and reusable quotation templates retain the
current quotation's bank instructions. Saved revisions, accepted orders and issued
files are never rewritten when settings change.

General order/property letters, payment receipts and commercial invoice/credit
templates can opt into company details. Preparing a new document resolves these
details and freezes them into its payload. A company settings edit increments the
company version, invalidating stale preparations. Statutory issuer identity and
signatures continue to use reviewed tax evidence. The shared renderer remains
industry independent; no customer address or reference-specific account is seeded.

Migration 20261105000100_company_document_settings adds an empty JSON settings
object to each company, retains existing directory RLS, extends the protected
source-issuer projection and introduces a tenant/office-checked defaults reader.
No existing customer, quotation, order, template or document snapshot is migrated.
Hosted rollout and verification status must be recorded after validation.

## P13L lightweight shared document styling (2026-11-05)

PDF paragraph spacing is consistent between multiline wording and editor nodes.
Compact source details and the sign-off have deliberate group spacing, and the
watermark is subdued. Sample correspondence and property details demonstrate a
populated layout without reading or writing customer records. This changes newly
rendered previews/documents only; it never rewrites published template content,
unpublished browser drafts or archived issued files.

The existing PDF engine now accepts bounded, tenant-template presentation data:
standard/letter/compact presets, text/title size, spacing, margins, dark colour
palettes, table treatment, title/reference alignment, logo placement/size,
repeating logos, a low-opacity logo watermark and a bounded repeating footer.
The editor groups these controls into focused panels and generates a preview only
on an explicit action. No additional rendering dependency, remote service, font
asset, database table or schema migration is introduced.

Order/property letters, payment receipts, commercial invoices/credits and statutory
document preparation carry this data from the reviewed template into the frozen
document payload. Custom quotation layouts use the same controls, renderer and
accepted revision metadata. Standard quotations retain their existing path.
Document-type required sections and all financial/access/signing rules remain in
force. Existing issued PDFs continue to download their archived bytes.

Selected layout sections can print their tables as compact labelled details. This
retains source titles, all repeated applicants, every accepted cell and pending
notices. It does not introduce formulas, arbitrary HTML/CSS or new customer fields.
The font family stays fixed; only the required face variants are embedded, with a
bounded warm-process cache for the existing font files. Branding images are embedded
once per PDF and reused across pages.

Booking intimation has a concise starter with accepted customers, property details,
booking date/reference and reviewed wording. Customer/property sections remain
mandatory; the other registered commercial sections are optional for this document
type. Existing saved layouts remain intact. Allotment, receipt and invoice section
requirements retain their existing rules.

Local validation: 34 document/layout/quotation/storage/recovery checks passed.
All ten editor scenarios passed across the main run and focused recheck, including
draft-only styling, explicit preview, fresh review, immutable publication,
read-only/mobile controls and required compact sections. Five-page stress-test
files were approximately 22 KB; Unicode, long rows and repeated letterhead/footer
placement passed and rendered samples were inspected. These fixture measurements
are not a general production performance benchmark. Ewissen template wording and
identity-field expansion are separate configuration/work items; no production
settings or client records were changed during implementation.

## P13K application-wide page organization (2026-11-05)

The source audit covers all 117 page routes and their composed view components.
Thirty-seven routes gain organization directly or through shared editors:
inventory, services, appointments/coupons, leaves, shift templates/schedules and
recurring plans, user/staff editing, office memberships, quotations, invoices,
receivables, reports, dashboard and tenant/business configuration. Existing CRM
and project record tabs, short focused forms, paginated lists, import steps and
calendar workspaces retain their existing navigation. The route-by-route audit
and unchanged-request comparison are in ignored `tmp/ui-audit/` artifacts.

Shared `SectionTabs` reuses the record-tab interaction and URL state. Editable
groups retain mounted controls so drafts, selected records and form submission
values survive tab changes. Native invalid fields and marked server field errors
select their panel. Read-only settings keep navigation outside disabled controls.
Report totals, filters and date context remain visible; drill-down actions select
their records panel. Invoice document preparation and receivable receipt controls
retain their mounted state. Permissions and module gates remain on the original
content; no business endpoint, accounting calculation or database schema changes
are part of this UI work. All 88 existing fetch call sites in the 49 changed
presentation files matched the prior source exactly.

General settings separate locale/format, email, working hours and special hours.
Company document templates separate wording, issuer details and PDF layout while
keeping enablement, review, publication and feedback together. Module settings
group sales, billing, operations and workforce with uniformly sized cards. Tenant
provisioning separates tenant details, the initial administrator and modules.
Organization member creation and the member list use separate panels. Tax
configuration and statutory-fact inputs are grouped without changing issuance,
review, numbering, signing or tax-eligibility controls. Destructive confirmations
remain explicit. Seed/cleanup tools were reorganized but were not executed.

The persistent local demo order was checked read-only after these changes: both
issued letters, its allocated unit and order/snapshot responses were unchanged;
zero business writes and zero browser errors. Browser verification is recorded
separately from the source audit; this does not claim every authenticated route
was visually opened or every backend business flow was rerun. No hosted writes,
push, deployment or migration has been performed for this UI pass.

Validation: all 61 relevant browser scenarios passed across the consolidated run
and focused correction runs. These cover existing save payloads, discard/retry,
module dependencies, read-only access, report figures/currencies and charts,
publication, lazy order sections, mobile containment, keyboard navigation and
hidden native/server field errors. Older intercepted fixtures were updated for
the current pricing-preview, office-scoped stock, staff-choice and effective
roster contracts. The synthetic host now provides route access to static detail
routes as well as the catch-all view. Screenshots of the order, report charts,
module dialog, document publication, product editor and native demo were
inspected. Optimized webpack build, TypeScript and whitespace checks passed;
changed-file lint has zero errors and one existing tenant-table dependency
warning. Native write-enabled finance/document scenarios have navigation updates
but were not rerun as part of this UI pass. Evidence: `tmp/ui-audit/` and
`test-results/organized-ui/`; no claim of exhaustive backend workflow coverage.

## P13K focused Sales Order detail (2026-11-05)

Order details now use a persistent compact summary and the existing access-aware
record tabs: Overview, Customers, Documents, Units, Payments and History. Units
appear only for saved unique units with the required active module and access;
generic service agreements retain the same shared composition without that tab.
Receivables and commercial invoice controls remain independently gated. Saved
instalments remain readable even without finance access. Only the selected panel
mounts its related lists, and the selected tab survives refresh through shared
URL state. Confirmation requirements and immutable-terms context stay visible.
Quotation metadata and bank instructions/terms are expandable within Overview.
Shared quotation summaries keep their existing complete default presentation.

No API, financial calculation, authorization, issuance, archival or schema changes
are introduced. Native local read-only verification exercised all six tabs on
SO-000001, both issued-letter links, the allocated unit and the receivable review
dialog; order/snapshot, document and reservation responses were unchanged, with
zero business writes or browser errors. Desktop/mobile screenshots were inspected.
Evidence is in ignored `tmp/local-demo/order-tabs/`. The isolated browser suite
passed all four checks across the focused runs; TypeScript, changed-file lint
and whitespace checks passed. Existing native workflow tests were updated to
navigate the new tabs but their write-enabled suite was not rerun here. Hosted
verification remains separate; this UI work remains local until explicitly released.

## P13K isolated local Supabase Storage (2026-11-04)

The persistent local demo now starts a separate Supabase Storage API, metadata
database and loopback gateway using `compose.local-storage.yml`. Generated local
credentials and persistent file/metadata volumes are independent of both hosted
projects. The existing PDF/branding adapters are reused. A narrow development-only
origin exception requires the dedicated local demo database; production and
Vercel continue to require the existing HTTPS Supabase origin. Missing credentials
with existing volumes and mismatched bucket privacy/limits fail explicitly.

The private PDF bucket allows 10 MiB files; the public branding bucket allows
512 KiB PNG/WebP assets. Gateway overhead does not reduce the PDF file limit.
See [LOCAL_DEVELOPMENT.md](LOCAL_DEVELOPMENT.md) for startup and preservation.

Verification: 16 local configuration/database-workflow checks and five existing
storage/document regressions passed, along with TypeScript and changed-file lint.
Real APIs in a separate local `storage-check` tenant created and confirmed a
synthetic order, issued an acknowledgement, retried its immutable request and
downloaded identical archived bytes twice. Unsigned private access, tampered
tokens, cross-tenant downloads and duplicate object uploads were denied. Restarting
all three storage services preserved the archive, metadata and subsequent native
download. Branding upload/read, size/MIME rejection, exact 10 MiB PDF acceptance
and oversized-file rejection passed. The user's SO-000001, its issued-document
list and Booking Intimation template version 2 were unchanged. Local evidence is
in ignored `tmp/local-demo/storage-verification.json`. No hosted operations,
migrations, push or deployment were performed for this storage change. Email
delivery remains outside this local setup.

## P13K quotation participants and company template publication

The standard quotation PDF now uses the same saved participant document blocks
as custom layouts and company letters. It prints every accepted customer and
representative, groups roles by identity, and uses transaction correspondence
instead of the primary directory contact's email/phone. Saved role captions are
retained, so generic business customers and Real Estate applicants share the fix.
Revisions without participant evidence keep their original saved customer display;
malformed supplied participant evidence fails validation. No live master lookup,
price recalculation, data migration or rewrite of archived issued files is added.

Implemented during the local booking walkthrough. The demo tenant's saved two-applicant quotation was
previewed read-only; its revision, snapshot and financial values were unchanged.
Focused regression coverage includes standard/custom PDFs, multiple applicants,
business representatives, grouped roles, correspondence and historical snapshots.
The literal `Leave blank` entered in two demo instalment notes was corrected by
the user through quotation revision 2, retaining the earlier revision unchanged.

Company template publication now confirms the successful version beside the
action, retains the saved fields in place and displays the issuance state.
Published content cannot be resubmitted unchanged through this UI; editing shows
an unpublished draft and requires fresh review. First publication of starter
values still requires review. Errors retain the draft, and stale-version reloads
require explicit discard. Successful PUT responses update the displayed saved
version directly, so a failed follow-up GET cannot misreport a completed publish.
The same control serves every registered document type and issuing company.
Native publication authority, version checks, archival rules and APIs are unchanged.
Run `npx.cmd playwright test --config playwright.document-templates.config.ts`
for the isolated browser regressions; every API in that host is synthetic.

Local verification passed seven browser scenarios and 45 document/participant
checks, TypeScript, changed-file lint and whitespace checks. Desktop/mobile
success captures were inspected. The real local demo's enabled version 2 was
also opened, edited without saving and explicitly reloaded: its saved content
was unchanged, with no business writes or browser page errors. No additional
template version was published in the demo tenant during this verification.

The walkthrough verification above is local. Staging and production release
verification is recorded separately under `tmp/document-publication-release/`.

## P13J built-in dropdown labels

System enum choices use sentence-case display labels across CRM, user/profile
forms, leave management, appointments, real-estate outcomes and tax settings.
Inventory units use explicit readable labels with their symbols. Enquiry status
labels are shared by the editor, list filter and record summary, retaining the
`CLOSED` → `Lost` business wording. Existing activity type labels use the shared
enum formatter as well.

Native and shared selects retain their original option values, including options
which previously inferred a value from their text. Custom names/stages/choices,
codes, currencies and acronyms are not globally rewritten. No stored-data migration,
schema or authorization change is required. Conventions and the focused test command
are in `docs/CONVENTIONS.md`; release verification is recorded separately.

## P13I ERP list navigation

Shared URL-backed presentation state covers CRM, reports, projects, quotations,
orders, receivables, invoice/document histories, catalog, teams, collaborators,
company/tax/access configuration, inventory, services, appointments and workforce
lists. Applied filters, search, page/size, sorting, selected tabs and report
drill-downs survive record navigation. Calendar date/view controls use the same
mechanism. User and tenant return addresses are isolated in tab-local storage;
ordinary list entry still starts at its explicit URL.

Shared page/access headers and programmatic Cancel/Back destinations restore the
matching list address. Mount-only pagination resets were removed; actual filter
changes reset the relevant pages. Opportunity pipeline initialization no longer
overwrites a restored pipeline. Successful resolved fetches can correct invalid
page bounds without treating a failed request as an empty result.

No data migration or authorization change is required. Unsaved forms, uploaded
files, bulk selections, records and permission metadata are not cached. Existing
server validation, activation, office constraints and native RLS remain authoritative.
Implementation and repeatable test guidance are in `docs/CONVENTIONS.md`.
Hosted verification and release status are recorded separately.

Local acceptance passed 19 focused navigation/report/help cases, nine existing
CRM edit/discard cases and four inventory/service/workforce regressions. The
navigation case also passed with sequential search typing; the roster's selected
week survived reload and its mobile pagination controls wrapped within the viewport.
The optimized build and TypeScript checks passed. Changed-file lint has no errors
and retains one pre-existing tenant-page dependency warning. These are synthetic
component/API tests, not a claim that every business workflow was retested.

## P13H shared contextual information controls

Page/section descriptions and optional field help share a click-to-open information
panel throughout business modules. Standalone guidance across CRM, access/team
configuration, companies, collaborators, documents, branding, tax, inventory,
workforce and real estate uses the same component. Long rich text scrolls within
the viewport; heading/close stay available on mobile. Optional explanations are
removed from the normal screen flow without deleting their content.

Errors, required constraints, warnings, permission notices, financial classifications,
record values, selected dates/timezones and full-versus-paged chart context remain
visible. Help in collapsed editors, disabled fields, dialogs and filter popovers
preserves editing state. No schema, query, access or calculation changes are needed.
Implementation conventions and the repeatable focused test command are in
`docs/CONVENTIONS.md`. Hosted verification and release status are recorded separately.

## P13G persistent local demo and migration automation

`local:demo` starts a dedicated persistent PostgreSQL Docker database and the real
app at `demo.localhost:3109`, applies committed migrations, and provisions generic
sample CRM data once through native APIs. Local credentials remain ignored;
hosted service credentials are cleared. Native non-bypass runtime RLS, profiles,
office grants and team scopes remain in force. The ordinary disposable regression
databases are separate. See `docs/LOCAL_DEVELOPMENT.md` for logins and commands.

The build hook applies pending migrations only in the registered staging project
and matching branch. Production builds only verify migration history and stop on
pending migrations, retaining the existing controlled release process. Project,
branch, target, database-reference, connection-mode and immutable-history checks
fail closed. No new business migration or hosted seeding is introduced.

Local acceptance passes eleven migration/environment guard checks, real logins for
administrator/managers/staff/isolation tenant, report counts, managed-team and
cross-tenant boundaries, non-bypass runtime RLS, chart rendering and mobile
containment. Restarting Docker and repeating setup preserve all rows in thirteen
identity/access/business tables. All 147 migrations apply on the fresh local DB;
repeat setup applies none. Optimized build, TypeScript and targeted lint pass.
Both hosted histories were checked read-only with no pending migration; staging
deployment verification is recorded separately from these local results.

## P13F sales report visualization

Sales summary and Team performance now include twelve count visualizations across
conversion, statuses, won/lost outcomes, follow-up coverage, activities, call
outcomes, grouped sources/stages and member comparisons. Existing authorized
responses supply all chart data; no new requests, queries, migration or access
changes are needed. Full-selection totals and paged comparisons are labelled
separately; overlapping metrics and mixed date bases are explained. Exact
currency-separated values remain in tables. Sort headers no longer inherit the
shared New/add plus icon. See `docs/TEAM_PERFORMANCE_P13D.md` for the chart contract
and isolated browser verification command. Hosted release status is separate.

## P13E team performance loading-time correction

Team comparison, totals and currency values now share one aggregate statement
instead of five repeated source/RLS passes. Drill-downs and attribution choices
also share their count/page population in one statement. Lightweight report options
replace the inactive sales-summary request; `/crm/sales?view=team` opens the correct
view directly. No result cache, data/access change or migration is introduced.
All 35 native/unit checks, nine browser scenarios, build, TypeScript and lint pass.
A 1,530-enquiry reference comparison has identical output and CSV bytes, with
about 4.6× lower local latency. See `docs/TEAM_PERFORMANCE_P13D.md` for the contract
and benchmark limits; hosted timings are retained in `tmp/team-performance-fast`.

## P13D team performance implementation

Sales reports adds a Team performance comparison with visible zero-work members,
former/source owners, full-selection totals, enquiry/status conversion, opportunity
outcomes, activity/call outcomes, exact currency-separated pipeline values and
matching paged record drill-downs/CSV. The generic CRM adapter reuses existing
industry source hooks, sharing/office RLS and the managed-team report guard.
No database or access-policy migration is required. All 34 native/unit checks,
eight browser scenarios, optimized build, TypeScript and lint pass; the final
comparison flows were repeated with the team-name context. See
`docs/TEAM_PERFORMANCE_P13D.md` for meaning, date/assignment bases and permissions.
Local and hosted verification status is recorded with the implementation checks;
this entry does not claim production deployment.

## P8-P13C release-wide regression gate (2026-10-31)

The release spans shared document editing and quotation layouts, payment receipts,
commercial invoices/full credits, partial billing, shared tax configuration and
arithmetic, frozen tax allocation, and manual statutory issuance. Runtime 5ddf4b8
is READY on all four staging aliases (dpl_AHN6xgLCCj4vPc9tWAuastd7GdkV).
The final ownership correction registers invoices under their actual Sales Order
and commercial/statutory document roots as siblings under the invoice. Service
permission requirements, sharing, office scopes and audit requirements are unchanged.

Release regression passed 1,286 native checks across all 134 native test files and
144 browser scenarios across all 71 browser specs, with no skips or unresolved
failures. Reruns use the appropriate isolated fixture modes; independent suites
use separate disposable databases. Historical release checks validate their pinned
Git source; the retirement test uses an isolated historical schema. Current HTTP,
office/workplace, module inventory, terminology and timeout fixtures were refreshed.
The 1,000-row import passed with 995 imports and five correction rows in 40 validate
and 40 import requests; replay did not duplicate rows. The 366-day override also
passed its existing 30-second application transaction bound in isolation.

The optimized build, TypeScript, targeted lint and rebuilt access/invoicing browser
checks pass. Fresh hosted staging QA verifies manual signing, exact private PDF
bytes, partial tax allocations, full statutory credits, replay and cross-tenant/
cross-origin denial; unconnected electronic signing stays blocked. QA invoices
were credited, the order cancelled and configuration/templates restored. Desktop
and mobile screenshots were inspected. No client records were used for write tests.

A fresh production backup (backups/p13/2e50728072fd) was fully restored locally,
including owners/ACLs, password-free role attributes/memberships and two stored
assets/references. The 11-migration upgrade and forced rollback preserved all
17,453 baseline rows across 138 tables, previous policies/functions and effective
native Read for seven business users. The upgrade adds 28 empty forced-RLS tables.
Production platform login and the existing tenant session passed read-only checks.
This is application recovery verification, not complete managed Supabase recovery.

The immutable P13 source/history gate is scripts/p13-release-readiness.cjs with
manifest docs/release-source-p13.json: baseline 136, candidate 147 migrations.
Production release order is maintenance, a fresh verified backup/restore/upgrade
rehearsal, all 11 migrations, main deployment/alias verification, then reopen and
repeat read-only checks. Electronic providers/IRP, unsupported tax cases and filing
remain outside this release's enabled scope. Private evidence stays in tmp/p13-release.

## P13C statutory documents - manual signing staging verified

Runtime 63abfa1 is READY on all four staging aliases, deployment
dpl_4tGHTPosMN7jVUbf9efxeWRw4CDW. Migration history is 147. India localization
supports registration/year numbering, immutable source reviews, reserved-number
voiding, required template sections, print archives and attested manual-signature
completion. Full statutory credits retain the completed original reference/date
and exact frozen values. Both archives and branding are in recovery inventory.
There is no industry dependency, current-master enrichment or second debt.

All 38 unit/native/recovery checks, four browser flows, optimized build, TypeScript
and lint pass. Desktop/mobile screens and four PDF cases were visually inspected.
Hosted QA verified exact signed private downloads, no preview allocation, request
replay, linked full credit, historical acknowledgement, foreign/cross-origin denial
and unconnected electronic-signing denial. Both QA invoices were credited, the
order cancelled, series disabled, mapping/templates restored and temporary tax/
contact configuration archived. No money was collected; immutable QA evidence stays.

Migration rehearsal proves rollback and preservation of all 160 preceding tables,
policies, functions and triggers. The staging cutover preserved prior rows/policies
and functions. A fresh 2,628,367-byte encrypted custom backup passed decryption/hash
and restore-list checks, not a full restore rehearsal. Local archive-path syntax
and inherited-office lookup issues were fixed before the successful fresh rehearsal;
browser label/scroll handling was corrected. No hosted migration history rewrite.
The owned local fixture was removed.

Electronic signing and IRP integrations remain pending. Different tenants may use
different providers; connections/credentials must be tenant-specific, with company
binding where required. Unsupported cases remain blocked. See
docs/STATUTORY_GST_DOCUMENTS_P13C.md for supported scope and the user workflow.
Production aliases, GitHub main and the root production link remain unchanged.
No Git push or production deployment occurred.

## P13B4 invoice tax allocations - staging verified

Runtime 29d1a84 is READY on all four staging aliases, deployment
dpl_Bs4gWPezw3JqX5RTuvmhTjq4tPiB. Migration history is 146. Tax-aware orders
use the shared invoice/payment/full-credit lifecycle with native frozen net and
component portions. Actual active draft/posting reservations bound new billing;
credits restore the original invoice components. Each invoice event/version and
full credit retains immutable evidence linked to the accepted order. Source
amounts, existing gross obligations and commercial PDF archives remain unchanged.

All 65 unique checks are verified across the main/focused reruns: 57 other
regression/unit checks and eight native tax-invoice checks. Three browser flows,
build and lint pass. Local and hosted desktop/mobile summaries were inspected.
Hosted QA verifies partial/final totals, exact credit reversal, component-identical
rebilling, foreign/cross-origin denial, frozen evidence after master archival,
unchanged source snapshots and the statutory PDF gate. QA invoices are credited
or cancelled and the order cancelled; temporary mapping/configuration is restored
or archived. Immutable QA financial evidence remains; no money was collected.

Migration rehearsal proves forced rollback and preservation of all 158 prior
tables/policies. Five reviewed billing functions are extended; other functions
and prior triggers are retained. The local SQL CASE syntax issue was corrected
before successful application; no migration history was rewritten. A fresh
encrypted archive passed decryption/hash and restore-list checks, not a full
restore rehearsal. The owned localhost fixture was removed.

Production aliases, GitHub main and the root production link remain unchanged.
No Git push or production deployment occurred. See
docs/INVOICE_TAX_ALLOCATIONS_P13B4.md. Approved INR/charge-free source bounds remain.
Next: P13C statutory document types, registration/year series, required particulars
and applicable electronic-invoicing controls. Tax-aware invoice/credit PDF issuance
remains blocked; internal INV/CN references are not statutory identities.

## P13B3 quotation tax pricing and order acceptance - staging verified

Runtime 84d34e3 is READY on all four staging aliases, deployment
dpl_7ykiEe4QhBvxGZYU8A3yXrC81KVQ. Migration history is 145. Prepared quotation
inputs have separate immutable pricing approval using the shared exact agreement
contract. Source discounts are allocated deterministically and gross must equal
the unchanged quoted agreement. Orders freeze approved tax evidence natively and
retain the original quotation snapshot. No industry-specific dependency, access
override, historical price rewrite or archived-PDF change was introduced.

Current approval scope is INR quotations without unclassified commercial charge
rows. Price differences, stale master facts and unsupported currency conversion
stay blocked. Preparation alone cannot create an order. Tax-aware orders cannot
fall back to commercial invoicing; native tax invoice allocations remain P13B4.
Pricing review does not certify statutory eligibility; issuance remains P13C.

All 55 unit/native/financial checks, two desktop/mobile browser flows, build and
lint pass. Native proof covers exact component/discount rounding, wrong-source
and tampered evidence, stale/duplicate approval, tenant/Restricted access,
concurrent approval and audit rollback of both approval and accepted order facts.
Hosted QA verified UI approval, approved acceptance, unchanged source snapshots,
frozen evidence after master archival, unapproved order rejection and the invoice
gate. Local and hosted screenshots were inspected. QA order cancellation and
configuration cleanup are complete; immutable QA evidence remains.

Migration rehearsal proves forced rollback. Staging cutover preserves all 156
prior tables and existing policies; only the P13B2 acceptance guard is replaced,
with other functions and previous triggers retained. A fresh encrypted custom
archive passed decryption/hash and restore-list verification, not a full restore
rehearsal. No migration history was rewritten. The owned localhost fixture was
removed. Production aliases, GitHub main and the root production link remain
unchanged. No Git push or production deployment occurred.

See docs/QUOTATION_TAX_PRICING_P13B3.md. Next: P13B4 frozen native tax allocations
for partial/final invoices and credits, followed by P13C statutory documents.

## P13B2 quotation tax inputs - staging verified

Runtime 06378a2 is READY on all four staging aliases, deployment
dpl_DiKpJYtqUvMhyvL3RTAZ9Aso2F7H. Migration history is 144. Saved quotation
revisions capture immutable issuer/recipient/profile versions and explicit dated
per-line supply evidence through shared tax contracts. Current quotation Edit
and existing tax-administration authority govern preparation; ordinary source
readers retain frozen evidence without master-directory access. Saved main
parties never fall back to current CRM contacts/accounts.

Preparation is not pricing/statutory approval. Prepared revisions are blocked
from order creation until tax-aware acceptance is integrated; ordinary unprepared
commercial orders remain supported. Commercial snapshots, amounts and PDF paths
are unchanged. Illustrations never classify existing charges or amend prices.

All 46 unit/native/financial checks, two desktop/mobile browser flows, build and
lint pass. A corrected deferred proof was rerun on a fresh database, including
forced rollback, immutable graphs, people/business recipients, changed contacts,
Restricted scope, acceptance races and strict audit rollback. Hosted UI capture
verified unchanged source snapshots, frozen facts after master archival, stale
and duplicate rejection, foreign/cross-origin denial and the acceptance gate.
Local and hosted screenshots were inspected. QA office mapping was restored;
temporary configuration was archived/disabled. Immutable QA evidence remains.

Migration 144 preserves all 154 prior tables, policies and stored functions;
prior triggers remain beside the additional acceptance guard. The encrypted
archive passed decryption/hash and restore-list checks, not a full restore
rehearsal. Its obsolete SQL operator was rejected before DDL, then refreshed and
verified. No hosted migration history was rewritten. The owned localhost fixture
was removed. Production aliases, GitHub main and the root production link are
unchanged; this increment has not been pushed to Git.

See docs/QUOTATION_TAX_INPUTS_P13B2.md. Next: P13B3 explicit pricing approval and
tax-aware accepted snapshots, then native invoice tax allocations. Statutory
issuance remains P13C; the prepared workflow is not production GST billing.

## P13B1 shared tax agreement calculator - staging verified

Runtime 94a870e is READY on all four staging aliases; migration history remains
at 143. One platform/tax/agreement contract calculates exact line discounts, flat
percentage components, inclusive/exclusive net and gross amounts and remaining
frozen tax allocations. Its explicit format/currency precision/policy supports
reuse across modules and industries without current master lookups or industry
assumptions. Canonical component ordering and remaining-balance apportionment
keep one-cent portions non-negative and final component totals exact.

Company tax profile administration offers a read-only saved-version preview
with optional partial allocation, changed-rate warnings and stale-version checks.
It retains actual Tenant Admin authority and creates no business/audit records.
All 50 unit/native/financial checks and three desktop/mobile browser flows, build
and lint pass. Local and hosted screenshots were inspected. All 23 hosted checks
pass, including frozen rates, stale versions, invalid inputs and foreign tenants.
The QA profile is disabled and its rates inactive. The local database was removed.

Before/after fingerprints preserve all 30 financial/source tables, existing native
functions, policies and migration checksums exactly. No schema migration or
production change was performed. Production aliases, GitHub main and the root
production project link are unchanged. See docs/TAX_AGREEMENT_P13B1.md. Approved
source facts, native tax-aware invoice allocation and statutory issuance remain
pending; this preview never reinterprets prior commercial charges or PDF bytes.

## P13A3 shared customer tax identities - staging verified

Runtime 0e2d65c is READY on all four staging aliases with migration 143. One
platform/tax/party contract, service and editor now supports reviewed tax
identities on canonical people and businesses. CRM supplies only its source
Read/Edit/Archive probes. Multiple GSTINs, explicit unregistered assessments,
immutable paginated reviews, archive/restore and stale-draft recovery are shared
across industries. Missing details remain Not assessed. No Real Estate policy,
linked-party inheritance or historical financial enrichment is introduced.

Migration 143 adds two empty forced-RLS owner-bound tables, fixed identity and
per-version proof guards. Forced rollback and staging migration preserve all
152 prior tables, existing policies and functions exactly. A fresh encrypted
application archive passed decryption/hash and restore-list checks; no full
restore rehearsal is claimed. No source values, grants or PDFs were rewritten.

The existing 123-test tax/operational suite, 28 focused native/API/ownership and
participant-snapshot checks, build, lint and isolated desktop/mobile browser flow
pass. Concurrent service/direct native writes, source action and Restricted Read
bounds, strict audit rollback and immutable history are checked. All 34 hosted
API checks pass; hosted desktop/mobile screenshots were inspected. QA sources
and identities are archived, and the disposable local database was removed.

Production aliases, GitHub main and the root production link are unchanged.
See docs/CUSTOMER_TAX_IDENTITIES_P13A3.md. Approved source selection and frozen
invoice tax evidence remain P13B; statutory issuance remains P13C.

## P13A2 shared exact tax arithmetic - staging verified

Runtime 1f4ee10 is READY on all four staging aliases with migration 142. One
industry-neutral platform/tax arithmetic contract now serves Appointment service
and product lines, Inventory purchases, Services previews and synthetic seed
pricing. Source-specific per-component/combined rounding choices remain explicit;
inclusive extraction and fractional allocations reconcile exactly. The rate
directory and frozen operational percentages use numeric/Decimal with exact
string API values. New master rates permit up to 12 meaningful decimal places;
invalid/excess precision is rejected rather than rounded into storage.

Migration 142 preserves all 152 prior tables' data, all policies and all prior
stored functions. No IDs, saved amounts, timestamps, snapshots, grants or PDFs
were rewritten. Forced rollback, rejected invalid master precision and historical
fractional/tiny rate preservation passed. A fresh encrypted application archive
was hash/decryption and restore-list verified. COPY backup transfers stalled at
the pooler; the two identified read-only backup sessions were closed, and normal
pg_dump INSERT mode completed before migration. No full restore rehearsal is
claimed for this archive, and no runtime compatibility/data-repair path was added.

All 123 unit/native/API/permission tests, three browser flows, build and lint
pass. Booking tax rounding and saved metadata preservation were checked, while
hosted QA verified exact rate strings, precision rejection, consistent service
and purchase results, frozen purchase values after master changes and foreign
isolation. Desktop/mobile screens were inspected. Temporary QA purchase/catalogue
records were canceled/inactivated and their new rate archived.

Production deployment dpl_EkQhmuCQqrwuxoRgR5vMMDx9kuFG, its three aliases,
GitHub main 4546cb2 and the root production project link remain unchanged.
Recipient registrations, approved source/supply/place-of-supply facts, statutory
tax allocation, numbering/PDFs and electronic invoicing remain later P13 work.
See docs/TAX_ARITHMETIC_P13A2.md and docs/GST_LOCALIZATION_P13_PLAN.md.

## P13A company tax configuration - staging verified

Runtime 3883abd is READY on all four staging aliases. Shared company registrations,
office bindings and immutable reviewed profiles support business-configured
supplies; no industry name determines tax treatment. Tenant Admin authority,
optimistic versions, strict audit transactions and forced tenant RLS remain
mandatory. One existing rate directory supplies exact frozen component evidence;
source changes warn without rewriting published history. India GSTIN checks are
offline structure/check-digit checks, not registration-status verification.

Migration 140 preserves all 146 preceding tables/policies/functions and adds six
empty configuration tables. Follow-up 141 (728b451) preserves all 152 tables and
policies while strengthening only the new review proof guard. Every intermediate
version in a transaction must retain its own complete history and rate evidence.
Populated migration and forced rollback rehearsals pass. An encrypted staging
application backup was decrypted/hash checked and its archive list inspected;
no full restore rehearsal is claimed for this fresh archive.

All 51 regression cases, two isolated browser flows, build and lint pass. The
final complete regression run passed without timeouts. Hosted QA verified normal
registration/mapping/profile changes, frozen synthetic rate values, stale-rate
warnings, foreign-tenant and cross-origin denials. Desktop/mobile header, history
and footer captures were inspected. Temporary QA configuration was disabled and
archived, with office mappings cleared and immutable history retained.

Production deployment dpl_EkQhmuCQqrwuxoRgR5vMMDx9kuFG, its three aliases,
GitHub main 4546cb2 and the root production project link remain unchanged.
Operational Tax.percent Float and existing amounts/charges remain unchanged.
Recipient tax identities, common exact arithmetic, approved source facts,
statutory allocation/numbering/PDFs and electronic invoicing remain P13 work.
See docs/TAX_CONFIGURATION_P13A.md and docs/GST_LOCALIZATION_P13_PLAN.md.

## P12 partial and milestone billing - staging verified

Source ae21e2d is READY on all four staging aliases. Commercial invoices now use
frozen billed allocations, separate from accepted order evidence and received
payments. Full/remaining, fixed, percentage, accepted payment-plan milestone and
selected-quantity choices share native allocation/rounding. Draft reservations,
source locks and deferred proofs prevent overbilling, including read-committed
writers waiting on the order lock. Fixed shares consume equivalent billing
quantities; these do not certify delivery or move inventory. Date/note edits retain
the saved allocation even when another invoice is credited.

The per-order customer statement distinguishes net invoiced, credited, unbilled,
draft-reserved and available value from received/applied/unapplied payments and
invoice/order outstanding. Applications share existing order advances without
creating another payment or debt. Full credit of one partial invoice releases
only its claims/applications; other invoices and source order payments remain.
Profiles, parent Read, module activation, office RLS and Restricted sharing remain
mandatory, with optional payment figures omitted when their rights are missing.

Migration 139 was applied only to staging after a readable encrypted application
backup. All 146 preceding tables retain their prior columns/rows and policies;
existing invoices receive full allocations without rewriting numbers, snapshots,
events, timestamps, applications or archived PDFs. Only four reviewed guards were
replaced; other prior functions are unchanged. Forced rollback and populated
history preservation passed with both single-office and independent-office
fixtures. No historical runtime fallback, module grants or tenant overrides.

The 75-case regression suite, three browser flows, two focused preservation/PDF
checks, six layout checks, build/TypeScript, lint and four-font tracing passed.
Hosted QA posted milestone, percentage and quantity invoices, split one advance
across them, rejected excess/duplicate milestones and typos, credited one invoice,
issued two real private PDFs and proved unchanged historical bytes and order
payments. Foreign tenants and cross-origin writes were denied. All PDF pages and
readable desktop/mobile statements were inspected. Synthetic QA histories remain;
the temporarily published company templates were disabled after verification.

Production deployment dpl_EkQhmuCQqrwuxoRgR5vMMDx9kuFG, all three production aliases,
GitHub main 4546cb2 and the root production project link remain unchanged. No main
push or production deployment. GST, statutory documents, general-ledger posting,
consolidated multi-order statements and partial credits within one invoice remain
outside P12. See docs/PARTIAL_BILLING_P12.md for current usage and boundaries.

## P11 commercial invoices and credit notes - staging verified

Source 5c26775 is READY on all four staging aliases. Full-order commercial
invoices reuse accepted customers, prices, discounts and charges without creating
a second receivable. Draft/post/cancel, explicit existing-payment applications
and releases, full credit notes, private INV/CN numbering and immutable history
use canonical Sales Order ancestry, current profiles/modules, office RLS and
Restricted sharing. Posted invoices block order cancellation even with Invoicing
disabled. This increment is not statutory GST or partial/milestone billing.

Company invoice/credit templates reuse the shared structured editor and issuance
engine. Issued files and replacements are immutable; credited invoice originals
require explicit acknowledgement and return exact archived bytes. Recovery covers
both PDF types. Rich template headings now stay with following content; module
disable confirmation distinguishes payment-plan wording from ordinary modules.

Migration 138 was applied only to staging after a readable encrypted application
backup. All 139 prior tables' rows, policies and functions remained unchanged;
forced rollback/preservation rehearsal passed. The 67-case invoice/order/payment/
receipt regression suite, two browser flows, six layout and four recovery checks,
build/TypeScript, lint and all four PDF font traces passed. Hosted QA issued real
private invoice and credit PDFs, credited through the UI, preserved historical
bytes and order balances, and denied foreign tenants, malformed and cross-origin
writes. All PDF pages and readable desktop/mobile captures were inspected. Only
isolated QA tenants had Invoicing enabled; their new templates were disabled after
verification, with clearly marked synthetic histories retained.

Production deployment dpl_EkQhmuCQqrwuxoRgR5vMMDx9kuFG, all three production aliases,
GitHub main 4546cb2 and the root production project link are unchanged. No main
push or production deployment. See docs/COMMERCIAL_INVOICES_P11.md for usage,
access boundaries, migration and the explicit commercial scope.

## P10 payment receipt documents - staging verified

Source 22e3237 is READY on all four staging aliases. Receivables reuses the shared
template editor, source controls and issuance engine for actual posted payments.
Receipts retain paid amounts, dates, methods, transaction references, allocations
and accepted customers; no second payment or tax invoice is created. Tenant-wide
RCT numbers and linked immutable replacements use a private transactional counter.
Reversed payments block new issuance; explicitly acknowledged historical downloads
reuse exact archived bytes. Independent receipt permissions retain parent Read,
record/office/sharing bounds and current activation, without automatic grants.

Migration 137 was applied only to staging after an encrypted readable application
backup; all 137 prior tables' rows, policies and functions remained unchanged.
Rollback/preservation rehearsal passed. Native receipt/access/numbering/race/audit
tests, four browser cases, storage/recovery checks, build/TypeScript, lint and font
tracing passed; a corrected hidden-office fixture was rechecked. Hosted QA issued
a real private PDF, refunded through the UI, proved unchanged historical bytes,
and denied foreign tenants, malformed inputs and cross-origin writes. PDF pages
and readable desktop/mobile captures were inspected. Recovery includes receipts.

The local disposable fixture was removed. QA receipt issuance is disabled again;
only explicitly synthetic staging records/files were created. Production aliases
and GitHub main remain at 4546cb2. No production write, environment update or Git
push. See docs/PAYMENT_RECEIPTS_P10.md for usage, scope and evidence limits.

## P9 quotation and payment-plan layouts - staging verified

Source 014bf50 is READY on all four staging aliases. Quotations and existing
named templates reuse the shared formatted editor, approved fields, required
source sections and sample preview. Optional layouts live in immutable quotation
snapshots; standard designs and archived files remain unchanged until explicit
new versions. Source totals, applicants, charge conditions and payment schedules
remain authoritative; no payment receipt or ledger entry is invented.

All 50 focused native checks and four final local browser cases passed, plus
build/TypeScript, lint, whitespace and font tracing. Hosted synthetic QA verified
named-template use, sample without saving, saved field/layout reload, unchanged
prior revision/prices, actual saved PDF, tenant denial and strict input/origin
checks. PDF pages and desktop/mobile captures were inspected. Longer fixed-choice
menus now stay within the viewport; editor controls fit narrow panels.

No migration, environment change, hosted database scripts, Git push or production
write. Production aliases and main remain at 4546cb2. See
docs/QUOTATION_LAYOUTS_P9.md for usage, boundaries and evidence limits.

## P8 shared document template editor - staging verified

Source 6030380 is READY on all four staging aliases. The shared editor adds
formatted paragraphs/headings, approved dynamic fields, source sections, page
breaks and sample previews to existing company document templates. Publication
retains actual-admin review, immutable versions and source-owned issuance.
Existing templates/files remain unchanged until explicit publication; no schema
migration, grants, environment update or production write was needed.

All 25 focused native and three final editor/issuance browser checks passed;
build/TypeScript, lint and font tracing passed. Hosted synthetic QA verified
preview without publication, saved-field reload, cross-tenant denial and unknown
field rejection. Desktop/mobile captures and generated PDFs were inspected.
The final hosted run used bundled Chromium and normal, unmocked HTTP transport.
No hosted sales/customer/payment/issued-PDF records were created. Production
and GitHub main remain at 4546cb2. This increment covers existing order/booking
letters and their schedule tables; standalone payment receipts, quotation PDF
layouts and named variants remain separate coverage. See [P8 scope and verification](DOCUMENT_TEMPLATE_EDITOR_P8.md).

## P7 import performance and history fix released to production

GitHub main and production now use 4546cb2; deployment
dpl_EkQhmuCQqrwuxoRgR5vMMDx9kuFG is READY on all three production aliases.
Application code matches verified staging, whose four aliases are unchanged.
The fresh encrypted application backup restored successfully, including 138
tables, owner/ACL and role metadata, and two stored objects. No migration or
maintenance block was needed. Read-only tenant checks passed across dashboard,
workspace, CRM, projects and quotations; platform listing remained forbidden.
Import history returned HTTP 200 in 4.2, 2.6 and 2.5 seconds for three retained
jobs/2,497 rows. Template download and browser history/dashboard checks passed;
heading-only captures were inspected. No production import/test records were
created. Refresh open ERP tabs. See [P7 release evidence](ENQUIRY_IMPORT_PERFORMANCE_P7.md).

## P7 history-refresh timeout resolved on staging

Commit 5a5deee is READY on staging. History counts only the authorized page in
one grouped child query, with the same permissions, office RLS, DTO and 20-second
transaction limit. No migration or data backfill was needed. At 2,116 retained
rows, three hosted requests succeeded in 3.4-3.6 seconds; previously history
failed after about 27 seconds. A fresh 61-row import completed all five history
refreshes without an error, retaining the correct 59 imports and two corrections.
All 33 import/team, 26 office and two local browser checks passed. Existing
history values were preserved; desktop/mobile captures were inspected. This
resolves the open issue in the earlier P7 measurement checkpoint below. All four
staging aliases are current; production remains unchanged. See [P7 verification](ENQUIRY_IMPORT_PERFORMANCE_P7.md).

## P7 performance measured - history optimization remains

Hosted 1,000-row comparisons measured 68.5% less row-processing time: about
36m 03s to 11m 20s, with 400 processing requests reduced to 80. Both versions
imported every row. The larger retained history exposed an unchanged history
count query exceeding the 20-second transaction limit. That issue remains
unfixed and is a production-promotion prerequisite. Processing timings exclude
history/detail refreshes; the P7 save phase resumed after a history-refresh
error. QA routing is restored; production is unchanged. See the [P7 measured comparison](ENQUIRY_IMPORT_PERFORMANCE_P7.md).

## Enquiry import performance - P7 staging verified

Commit 2cd77e1 is READY on the separate staging project, with all four staging
aliases verified. Imports use up to 25 rows per request, a cooperative time
budget, compact progress and request-local choice lookups. All 32 native checks
and two local browser checks passed; the 1,000-row test used 80 processing
requests. Hosted QA verified 59 imports, two correction rows, reload, mobile
rendering and foreign-tenant denial using six processing requests for 61 rows.
No schema/data migration or Git push was needed. Production and its three
aliases remain unchanged at 579d642. See [P7 implementation and verification](ENQUIRY_IMPORT_PERFORMANCE_P7.md).

## Participant/document production release - P6C complete

Release 579d642 is pushed to GitHub main and READY in production, with all
three production domains verified. All 136 migrations are applied; the 137
history attempts retain the one original rollback exactly. Production is open
after a 10-minute-30-second access barrier. Staging routing remains unchanged.

The final encrypted backup restored and upgraded in isolation. Original values
in 132 application tables, all original history rows, profiles, rules, grants,
assignments, offices, sharing, snapshots and financial rows are preserved.
Five new tables started empty; no historical facts were invented.

Live ordinary-role checks matched all seven accounts, 161 action decisions and
1,235 record/action bindings; foreign-tenant reads remain denied. Sixteen API
status checks, two visually inspected heading captures, final security/role
verification and exact recovery/download checks for both stored logos passed.
No business fixtures or transactions were created for production testing.

New requirements/templates remain unpublished; modules and saved staff profiles
are not expanded by deployment. Post-release notes remain local to avoid a
second build. See [P6C production evidence](PARTICIPANTS_PRODUCTION_RELEASE.md).

## Participant/document production preflight - P6C

A fresh encrypted pilot snapshot restored and upgraded from 132 to 136
migrations in an isolated copy. Seven accounts retained all 161 resource/action
decisions and 1,235 record/action bindings. Original values/IDs, profiles,
grants, roles, history and both logo references/files are preserved. Eight
existing-session read-only API checks and Dashboard rendering passed.

The proposed release retains P6B's tested application, with documentation-only
additions. A main push dry run passed. Production remains open at f9e24db,
with 132 migrations; no live freeze, migration, push or deployment occurred.
Execution awaits the separately agreed maintenance window because all tenants
will briefly lose access. See [P6C runbook](PARTICIPANTS_PRODUCTION_CUTOVER.md).

## Participant and document staging release - P6B

P1-P5 are deployed to the staging project at ae3e491, with 136 applied
migrations and zero pending. Production remains at f9e24db with 132 applied
migrations; no production mutation or Git push occurred.

A refreshed staging copy retained all original values, grants and snapshots.
199 accounts matched over 4,577 resource/action checks and 1,932 record/action
bindings. A final encrypted staging backup restored all application data,
12 stored files and nine saved references before the hosted four-migration
cutover. Existing RLS, triggers, ACLs and runtime role attributes were verified.

Hosted synthetic tenant acceptance recorded 160 successful HTTP status checks,
real private PDF downloads, generic and Real Estate issuance/replacements,
financial/source freshness and negative access/module tests. Five browser
captures and ten PDF pages were visually inspected. Temporary QA settings were
restored; the new test issuer is suspended and has no profile assignments.

Historical records retain their recorded evidence without inferred backfills.
P6C remains the separately authorized production release gate. See
[P6B evidence](PARTICIPANTS_STAGING_RELEASE.md).

## Participant/document pilot rehearsal - P6A (local)

A fresh encrypted online pilot snapshot upgraded from 132 to 136 migrations
inside an isolated restore. All 132 original application tables and 133 history
attempts retained their values/IDs. Existing assignments, profiles, action rules,
offices, sharing, module flags, financial rows and snapshots remain exact. The
five new tables stay empty; no customer/property facts or references are invented.

Seven existing accounts matched across 161 resource/action checks and 1,235
account/record/action bindings under ordinary non-BYPASSRLS runtime authority.
Original owners/ACLs, global role metadata and two saved storage references match.
Two encrypted logo objects verified; original/replacement order PDF recovery and
new reference coverage have separate synthetic checks. Nineteen release/storage
checks, changed-tooling lint, source inventory and whitespace checks passed.

Actual PostgreSQL 17.11, locale/provider and six managed DDL triggers were checked.
ICU versions differ (153.121 hosted, 153.128 local); full Supabase services and
hosted UI behavior remain separate acceptance. No application ran on pilot data.
The owned copy/network were removed. No hosted schema, object or deployment write.

The candidate has a separate 136-migration manifest; the released R10 manifest is
unchanged. P6B staging acceptance and P6C separately approved production release
remain. See [P6A evidence](PARTICIPANTS_P6_REHEARSAL.md).

## Shared document issuance - P5 (local staging)

Shared issuance now supports reviewed operating-company templates, a generic
order acknowledgement and Real Estate booking-intimation/unit-allotment letters.
The source owns immutable document rows and exact private PDF versions, with
explicit reasoned replacements. Real Estate owns property evidence and current
hold/allocation eligibility; finance independently supplies authorized balances.

Read, Create and Export record bounds intersect with native source, office and
Restricted privacy. Limited issuer/template-company projections avoid granting
the company directory. Preparation is rechecked after rendering/upload; strict
audit, replay/concurrency guards and conservative failed-upload handling retain
one committed issuance per request. New permissions never expand old profiles.

Multiple accepted applicants, commercial lines, instalments, pending charges and
posted balances render through the shared plaintext/table engine. Unknown ledger
balances remain unverified. Old missing evidence requires explicit source and
quotation/order correction, never automatic reconstruction. National identifiers,
KYC uploads, electronic signing and ownership calculations remain outside scope.

134 regression checks, 12 focused document/access checks and the final scoped
non-admin issuance check passed (overlapping counts). Migration 136 preserves all
135 prior tables/policies/functions and passed forced rollback; new tables start
empty. Build/TypeScript, targeted lint and whitespace checks passed. Two complete
Real Estate PDFs, a generic PDF and long-table pagination were visually checked.
All eight final browser scenarios passed; four desktop/mobile document views
were visually inspected. Detailed evidence is in the P5 document/receipt.

No hosted migration, push or deployment. P6 is the pilot-copy preservation and
separately approved release phase. See [P5 evidence](DOCUMENT_ISSUANCE_P5.md).

## Shared booking composition - P4 (local staging)

Creation review binds its saved quotation ID/revision, customer and exact terms.
New orders get tenant-unique transactional references and immutable calendar
order dates. Existing active orders can be reopened; replacement retains the
existing cancellation/revision contract. Old orders keep unrecorded metadata.

Confirmation review uses current requirements against frozen source evidence;
actual confirmation still reauthorizes and checks again. Reservations/allocation
and receivables/payments keep independent permissions and states. Multiple units
and customers do not multiply an agreement or its financial balance. Generic
Booking labels work with Real Estate off; its applicant preset stays separate.

116 native/regression checks and six final browser scenarios passed. Four final
desktop/mobile screenshots were inspected. Migration 135 preserves 134 prior
tables/policies/functions, including a populated confirmed order and history,
with forced rollback and private counter checks. Build/TypeScript, targeted lint
and whitespace checks passed. Prior functions and security policies are unchanged.

No hosted migration, push or deployment. P5 is next: shared document issuance
and Real Estate letter providers. See [P4 evidence](BOOKING_COMPOSITION_P4.md).

## Customer details and confirmation requirements - P3 (local staging)

Common customer correspondence forms, tenant captions and role-specific
confirmation requirements are implemented. Generic tenants use shared customer
terms; Real Estate supplies CIF/applicant labels through its preset. Saving
transaction correspondence changes neither master identity nor record access.

Tenant Admin previews affected readable draft orders before publishing versioned
requirements. Confirmation validates the selected frozen quotation revision,
records the exact accepted rules and never repairs old evidence from live data.
Source/configuration conflicts preserve drafts for explicit discard/reload.

54 focused checks, 111 native/financial regressions and four browser scenarios
passed; four desktop/mobile screenshots were inspected. Migration 134 passed
rollback and preservation of 133 preceding tables and prior policies/functions,
with only the documented order-guard exclusion for the new evidence column.
Build including TypeScript, targeted lint and whitespace checks passed.

No hosted migration, backfill, push or deployment. P4 is next: booking composition
and its references/dates. See [P3 evidence](PARTICIPANTS_P3.md).

## Shared customer participation - P2 (local staging)

Source-owned participant storage, scoped reference choices and the common
repeatable editor are implemented. Generic customers/businesses work with Real
Estate disabled; its extension supplies applicant/co-applicant labels. Saved
unavailable selections remain intact, while new roles and explicit refresh
require current directory Read. Source Read/Edit, office/privacy RLS, security
locks, optimistic versions and strict audit bound every save.

New quotation revisions copy accepted participant evidence; existing orders and
historical snapshots stay frozen. The editor reloads full parent fields after
independent participant saves before accepting the new source version.

43 unit/architecture/calculation checks, 94 native/financial regressions and two
browser scenarios passed; desktop/mobile screenshots were inspected. Migration
133 passed rollback and exact preservation of 132 preceding tables/policies/
source functions. Build, targeted lint and whitespace checks passed.

No hosted migration, backfill, push or deployment. P3 is next: common details
forms and bounded requirements/presets. See [P2 evidence](PARTICIPANTS_P2.md).

## Shared customer participation - P1 (local staging)

Shared, versioned snapshots support repeatable person/business participants,
transaction-specific roles and stable source IDs. New quotation versions capture
the authorized customer context; orders retain the exact selected revision.
Foreign/ambiguous sources and request-body snapshot injection are rejected.
Historical documents are not rewritten or inferred from current contacts.

43 unit/architecture/calculation checks and 64 native integration checks passed,
with the existing 132-migration preservation/rollback rehearsals. Build and
targeted lint passed. The receivables overview now obtains its page, summaries
and currencies from one scoped statement after repeatable local timeout failures;
no timeout, access predicate or financial transition was relaxed. Failed and
released-code comparison runs are retained separately from the passing receipt.

The plan separates common document issuance from Real Estate-owned property
inputs and the two letter templates. Editable co-applicants remain P2; no new
CIF screen or letter generation is claimed in P1. No schema migration, backfill,
hosted deployment or production change. See [P1 evidence](PARTICIPANTS_P1.md) and
[the phased plan](CUSTOMER_PARTICIPANTS_BOOKING_PLAN.md).

## R10 - Production release completed (phase 6F)

Explicitly authorized maintenance completed on 2026-10-28. GitHub main and
all three production domains now serve f9e24db on the verified READY deployment.
The 25 migrations applied once: 132 applied, zero pending, with the original
rolled-back history attempt retained. Access reopened after approximately ten
minutes; original runtime role settings, global grants and object ACLs match.

Fresh protected recovery set 541042ae5789 passed isolated restore and upgrade
checks across 117 original tables and two branding objects/references. Live
access matched seven existing accounts, 42 resource decisions and 459 record
bindings. Tenant read-only smoke and fresh platform sign-in passed; foreign
tenant and platform/business boundaries remain enforced. Both stored objects
match their saved byte lengths and hashes. No production QA fixture was created.

Staging was unchanged. These post-release notes are local only and do not
trigger another build. Production is open; any destructive recovery after new
client work requires a separate data-loss decision. See the completed
[production release record](PRODUCTION_RELEASE_R10.md) for scope and evidence.

## R10 - Consolidated release readiness (phase 6E)

The targeted technical review passed across staging phases 6C-6D6. Runtime source
is unchanged from tested candidate 525b853; subsequent changes are documentation.
Authenticated CLI reads resolved the old direct-helper 403 without another login.
All three staging and three production domains match their expected READY
revisions. Production remains on 107 applied migrations (108 history attempts,
one rolled back); staging has 132. The 25 pending migrations are identified by
the pinned R10 inventory. Runtime roles retain their expected non-bypass bounds.

Both retained recovery sets authenticated offline, including 13 stored objects;
prior isolated restore and pilot-copy access comparisons were reviewed. These
are historical snapshots, not a fresh cutover backup. Required environment keys,
authentication origins, live storage inventories and Git deployment branches were
checked read-only. GitHub main/staging remain at 160becb and can fast-forward to
the reviewed source. No push, deployment, migration or production write occurred.

Next is a production-release decision and agreed maintenance window, followed by
fresh recovery verification and the explicit cutover. This review grants no
production execution approval. See [consolidated evidence](RELEASE_REVIEW_R10.md)
and [R10 execution/recovery steps](PRODUCTION_CUTOVER_R10.md).

## R10 - Hosted sharing and browser editing (phase 6D6)

188 hosted checks verified actual mobile enquiry/project edits, desktop/mobile
Sharing controls, combined user/team grants, immediate revocation and private
source boundaries across enquiries, quotations, orders and receivables. None and
missing actions remain bounds; parent sharing governs child projects. Read-only
financial pages expose no edit/confirm/cancel controls. Eight captures were
visually inspected after completing panel animations.

75 cleanup checks and 89 independent read-only audit checks verified six archived
accounts, zero selected grants on six Restricted policies, two archived projects,
a closed enquiry/Lost opportunity and a canceled order with no outstanding balance
or payments. One immutable quotation version remains; no PDF was issued.
Runner failures and resumed receipts are retained; uncertified counts excluded.
No application/schema/deployment change, push or production write.

Staging has 132 verified applied migrations. Vercel metadata still returns HTTP
403. Next: consolidate release readiness across phases 6C-6D6, then renew target
verification and recovery at a separately authorized production cutover.
See [sharing evidence and limits](STAGING_SHARING_R10.md).

## R10 - Hosted invitations, activation and shared managers (phase 6D5)

274 hosted checks verified two managers sharing one team, one manager overseeing
two teams, selected-team counts and immediate authority refresh after demotion.
Invitation checks verified real mobile acceptance and exact grants, one-use,
wrong-tenant, revoked, stale-profile and suspended-inviter rejection. All 12
modules enforced both activation layers, dependencies, API and widget boundaries;
retained service values survived reactivation. Original QA settings are restored.

76 disposable-local onboarding/account tests passed, including expired tokens.
Natural seven-day hosted expiry was not simulated by changing hosted dates.
68 cleanup checks and 86 independent audit checks verified six archived users,
two closed enquiries, three canceled activities, retired configuration and one
consumed invitation retained as history. Two Chrome captures were inspected.

No application/schema/deployment change, push or production write. Staging has
132 verified applied migrations. Vercel metadata still returns HTTP 403. Next:
remaining hosted browser-write/Restricted-sharing paths and release review.
See [governance evidence and limits](STAGING_GOVERNANCE_R10.md).

## R10 - Hosted Leaves and Shifts (phase 6D4)

Hosted synthetic checks verified leave eligibility, reporting-manager versus
admin-only approval, self/unrelated reviewer denial, booking conflicts and bulk
rollback, terminal transitions, office transfers and neutral roster privacy.
Weekly plans correctly precede recurring plans and daily availability; the runner
expectation was corrected without changing application access or scheduling code.

The API runner reached 172 checks before an interrupted browser response wait.
The one saved mobile request was recovered without resubmitting. A completed
36-check recovery receipt, two inspected Chrome captures, 74 cleanup checks and
98 independent audit checks verify the final state; counts overlap. Seven leave
requests are terminal, one booking canceled, six accounts archived, three
placements canceled and live test work configuration retired. History is retained.

No application/schema/deployment change, push or production write. Staging has
132 completed migrations. Fresh Vercel metadata verification is blocked by HTTP
403 and must be renewed before release. Invitation, activation and remaining
browser/sharing gates are next. See [evidence and limits](STAGING_WORKFORCE_R10.md).

## R10 - Hosted appointments and office inventory (phase 6D3)

168 hosted checks verified receipt idempotency, stale stock/office conflicts,
source-office booking sales/restores, coupon pricing, hidden booking conflicts,
scoped staff choices, saved financial reads without catalogue Read and invoice
export. Two simultaneous six-unit sales against seven units admitted one request
only. Two desktop/mobile Chrome captures were visually inspected.

The existing appointment-authorized Staff identity lookup contract was retained;
the separate booking picker enforces office/date eligibility and captured context.
Runner lookup/query expectations were corrected, preserving earlier successful
writes rather than replaying the fixture. No application access rule changed.

57 cleanup checks and 95 independent read-only audit checks verified three canceled
orders, four canceled appointments, six archived accounts, two zero stock balances,
canceled workplaces and removed availability. Received purchase and invoice history
remain intact. No application/schema/deployment change, GitHub push or production
write; staging stays at 132 migrations on candidate 525b853. Next: hosted Leaves
and Shifts, then remaining activation/invitation/browser gates. See
[operational evidence and limits](STAGING_OPERATIONS_R10.md).

## R10 - Hosted financial transitions and source privacy (phase 6D2)

229 hosted checks verified quotation revisions and PDF issuance, frozen order
snapshots, idempotent order/payment/reversal requests, precise allocations, stale
and invalid-payment rejection, corrections/refunds and replacement agreements.
Office and tenant boundaries, source Restricted sharing, financial/source Read
separation, filtered balances, latest-document dashboard/drill-down populations
and the existing sales CSV passed. Two Chrome captures were visually inspected.

All financial assertions completed in one run. Its cleanup used POST rather than
PATCH for stage changes; targeted normal-API repair and an independent 101-check
read-only audit verified five canceled orders, four closed opportunities, four
archived accounts and resolved receipts/grants. Immutable QA document history,
including one issued PDF, remains. Failed-exit and repair evidence are retained.
No application/schema/deployment change, GitHub push or production write. Staging
remains at 132 applied migrations on candidate 525b853. Next: hosted appointments
and inventory, then Leaves/Shifts and remaining invitation/browser cases. See
[financial scope, evidence and limits](STAGING_FINANCIAL_R10.md).

## R10 - Hosted team, office and partner boundaries (phase 6D1)

The current staging candidate passed 162 hosted checks and 80 cleanup checks.
Two-team manager and Staff populations, separate Read/Edit limits, report/CSV
scope, office/subsidiary grants and fresh session revocation were verified through
ordinary APIs. Partner login grants, workforce masks, immutable external identity,
saved introduction evidence, owner/origin report separation, archive suspension
and explicit reactivation passed. Three Chrome captures were visually inspected,
including mobile team selection, its count and preserved drill-down link.

An independent read-only audit verified cleanup across all seven runner attempts:
40 new accounts archived, 33 non-admin accounts without profile/office grants,
27 enquiries closed and 15 activities canceled; new team/profile/directory entries
are archived. Failed attempts are not completion evidence. Application source,
schema, deployments, production and saved browser sessions are unchanged. No push.
Next: hosted financial/source/report and operational acceptance, plus invitations
and broader sharing/browser flows. See [scope, evidence and limits](STAGING_BOUNDARIES_R10.md).

## R10 - Hosted staging release and initial acceptance (phase 6C)

Candidate 525b853 is READY on all three staging aliases. A restored staging copy
verified all 21 pending migrations, 121 original tables, existing profiles/sharing
and matching six-resource read populations across 131 accounts. Fresh encrypted
cutover recovery verified 11 stored objects and eight saved asset references.
Live staging reached 132 applied migrations with zero pending; runtime access
was restored after approximately 3 minutes 15 seconds. Production is unchanged.

Initial hosted acceptance passed 45 checks using isolated QA tenants and ordinary
APIs. Five desktop/mobile Chrome captures were inspected; synthetic records were
archived. The first test assumption about administrator office access was corrected
against the existing policy without changing application grants. Wider hosted
module, multi-team, external-login and report/write acceptance remains. No GitHub
push or production deployment. See [staging evidence and limits](STAGING_RELEASE_R10.md).

## R10 - Pilot-copy migration and access comparison (phase 6B2)

The corrected pilot baseline is 107 applied migrations plus one rolled-back
attempt (108 history rows): 25 migrations were pending. The earlier 6B1 counts
confused attempts with applied migrations; its original backup/restore evidence
remains retained. A shared history-summary helper and regression now distinguish
these counts and reject invalid history.

An isolated pilot copy reached 132 applied migrations with the original failed
attempt preserved. All 117 prior tables retained their original values under the
reviewed translations. Five profiles and 870 resource/action rules match their
conversion contract. Seven accounts have identical readable populations across
six resource families: 42 decisions and 459 account/record bindings. Original
owners/ACLs, global memberships, individual project assignments and initial-office
placement were verified; no sharing or partner attribution was invented.

Actual Supabase DDL event definitions were replayed unchanged. The operator is
non-superuser and runtime checks use ordinary non-BYPASSRLS authority. PostgreSQL
17.11 and locale settings match, but ICU versions and full managed services differ;
hosted staging UI/write/report acceptance remains required. Both the disposable
container and internal network were removed. No hosted data or deployment changed.
See [pilot upgrade scope, evidence and limits](PILOT_UPGRADE_R10.md).

## R10 - Pilot backup and application restore (phase 6B1)

Read-only production preflight verified 108 applied migrations against the reviewed
R10 inventory: 24 are pending, including R9 permission translation. A fresh
encrypted pilot backup restored 117 tables with matching data, financial evidence,
ownership and ACLs. All 31 role definitions and 25 memberships match; both stored
branding objects and their saved references verify. The disposable copy used an
internal network with no published ports or running application and was removed.

See [pilot recovery evidence](PILOT_RECOVERY_R10.md). The pending upgrade, effective-
access comparison, six managed event triggers and environment fidelity remain
unverified. This is application-schema recovery, not complete Supabase recovery
or release approval. No hosted data, roles, storage or deployment changed.

## R10 - Local release readiness and recovery (phase 6A)

The separate R10 inventory pins all 132 migrations while preserving the R5
manifest and historical comparison rules. Real Prisma deployment order matches
the historical rehearsal schema. Persisted encrypted database/role archives
restore into a fresh local cluster with matching data, RLS, grants and ownership.

Verified locally on 2026-10-28: 17 source/history/storage checks and 45 restored-
database checks pass with zero skips, alongside 132 migration rehearsals and
18 native stock preservation checks. Both synthetic containers were removed.
No hosted records, deployments or saved browser sessions changed.

See [R10 release readiness](RELEASE_READINESS_R10.md) for commands, evidence,
snapshot/ACL comparison rules and remaining gates. Actual target history, fresh
pilot database/storage recovery, copied-data effective-access comparison and
hosted staging acceptance remain required; this is not production approval.

## R10 - Architecture baseline cleanup (phase 5, local)

The original 23 architecture assertions now pass unchanged. Generic stock
corrections and native booking posting have separate adapters with shared fresh
stock authority. Audit/coupon/dashboard/seed date offsets use the shared business-
time helper directly; no dashboard export alias remains. Inventory office and
workforce staff-choice validation/query/module checks live in their owning
services; both routes remain transport adapters with native scopes intact.

169 checks pass together, plus 17 booking checks including one new stock-posting
case: 170 distinct checks across both runs. Ten Chrome flows pass together;
stock/audit/coupon captures inspected. All 132 migration rehearsals and 18 stock
preservation checks pass. Build, TypeScript, lint and whitespace pass. No schema,
data, grant or permission migration; no assertion skip or compatibility fallback.
See [cleanup contract and verification](ARCHITECTURE_BASELINE_R10.md).
Next is release-readiness and copied-data recovery/acceptance verification.
Nothing pushed or deployed; pilot data and hosted sessions unchanged.

## R10 - Dashboard attribution and matching records (phase 4C2b, local)

Dashboard sales filters use shared identity/original-introduction predicates.
Module-owned SQL sets feed CRM/document KPIs, previews, source-backed choices and
paged drill-downs with the same filters/calendar dates. Plans count current
revisions once. Missing source Read omits dependent filtered widgets explicitly;
financial Read remains independent. Fresh transaction authorization and native
RLS retain tenant, office, sharing and source privacy. Operational/project-directory
totals keep their own basis; optional project sales columns follow sales filters.

93 service/native checks pass, plus a final nine-case dashboard rerun. Twelve
distinct Chrome flows pass across combined/focused runs; desktop/mobile captures
inspected. Build, TypeScript, lint and whitespace pass. All 132 migration rehearsals
and 18 stock checks pass; no schema/data migration. The wider architecture scan
has 20 passes and three pre-existing inventory/audit findings in unchanged files;
those remain the next cleanup before release acceptance. See [contract and evidence](PARTNER_DASHBOARD_R10.md).
Hosted recovery, copied-data rehearsal and release gates remain. Nothing pushed
or deployed; pilot data and hosted sessions unchanged.

## R10 - Receivable attribution reporting (phase 4C2a, local)

Receivables reuse shared salesperson-type and original partner/saved-supervisor
filters through the canonical opportunity. Rows, paged counts, numeric balances,
aging and source-backed choices share the matching opened/confirmed order set.
Financial Read remains independent of source Read; origin filters and selectors
require opportunity Read and its scopes. Sharing never transfers source access.
No copied child attribution, financial rewrite or access/data migration.

84 service/native checks and nine distinct Chrome flows pass; desktop/mobile
captures inspected. All 132 migration rehearsals and 18 native stock checks pass.
Build, TypeScript, lint and whitespace pass. See [financial reporting contract](PARTNER_FINANCIAL_R10.md).
Next is phase 4C2b CRM/document dashboard attribution, matching links and choices.
Hosted recovery, copied-data rehearsal and release gates remain. Nothing pushed
or deployed; pilot data and hosted sessions unchanged.

## R10 - Activity attribution and performance (phase 4C1, local)

Activity overview, workload/type/call-outcome tables and My Work drill-downs now
share explicit internal/external assignee and saved partner/supervisor filters.
Completion credit follows the assigned user, separate from the completion actor.
Origin filters require readable source records; source-backed choices expose no
private directory. Gaps retain their opportunity-owner and all-type/date basis.
CSV reuses list predicates, intersects Read/Export bounds and rejects over 2,000
rows. Common filter helpers and the unchanged activity ORM scope are reused by
sales/report callers; SQL Read projection has parity checks for every scope.

76 service/native tests and six Chrome flows pass together with no skips.
Desktop/mobile captures inspected; build, TypeScript, lint and whitespace pass.
All 132 migration rehearsals and 18 stock checks pass; no schema change.
See [activity contract and verification](PARTNER_ACTIVITY_R10.md). Next is phase
4C2 source-derived financial reporting and dashboard attribution. Hosted recovery,
copied-data rehearsal and release gates remain. Nothing pushed or deployed;
pilot data and hosted sessions unchanged.

## R10 - Introduction controls and sales reporting (phase 4B, local)

Tenant Admin selects an optional introducing collaborator on new enquiries/direct
opportunities; external logins self-attribute without directory access. Existing
records and conversion display immutable saved evidence. Failed/stale selections
preserve drafts. The shared evidence type and controls are industry-independent.

Sales reports independently filter internal/external sales owners, recorded partner
origin, a partner and supervisor at introduction. Grouping, values, drill-downs,
counts and CSV use the same readable source sets; choices expose only source-backed
IDs/names, including archived partners, without granting private directory access.
No login/membership join duplicates outcomes. Null attribution is not internal
origin. Saved supervision is separate from current directory supervision.

68 service/native checks and six distinct Chrome flows pass, including focused
final reruns. Build, TypeScript, lint and whitespace pass; desktop/mobile captures
inspected. All 132 migration rehearsals and 18 stock checks pass; no new migration.
See [controls/reporting contract](PARTNER_REPORTING_UI_R10.md). Next is phase 4C
activity performance and source-derived financial/dashboard integration. Hosted
recovery/staging acceptance and production release gates remain. Nothing pushed
or deployed; pilot data and hosted sessions unchanged.

## R10 - Partner introduction evidence (phase 4A, local)

Enquiry/direct-opportunity creation records an external actor's own collaborator,
or an active same-tenant partner explicitly selected by Tenant Admin. The native
snapshot preserves code, name and supervisor at introduction. It grants no access.
Conversion inherits exact source evidence, including null; reassignment, rename,
supervisor change and archive do not rewrite it. Ordinary source edits and SQL
forgery are rejected. No partner is inferred from assignee, email or referrals.

Migration 132 adds nullable source fields/FKs/indexes without backfilling existing
records or changing access. All 132 preceding tables, policies and functions pass
rollback/preservation rehearsal. 52 service/native regression tests, 18 native
stock checks, build, schema, TypeScript, lint and whitespace pass. No UI changes.
See [attribution contract and verification](PARTNER_ATTRIBUTION_R10.md).
Next is phase 4B selection/read-only controls and partner/internal reporting/KPI
filters; existing dashboards/totals are unchanged. Hosted backup/recovery and
release gates remain. Nothing pushed or deployed; client data unchanged.

## R10 - External login-management screens (phase 3B2, local)

Tenant Admin can create/invite named collaborator logins and manage profiles,
offices, account status and pending invitation links from Users > External
collaborators > Manage logins. Shared editors retain fixed account identity,
explicit grants, stale-save protection, dirty drafts and mobile footer controls.
External identity remains distinct from employment; supervisor responsibility
never supplies access. Archive/restore retains the phase 3B1 lifecycle contract.

91 API checks and 12 distinct Chrome flows passed; the three new screen flows
also passed together after correcting one test's authority-revocation timing.
All 131 migrations, rollback/source preservation and 18 native stock checks passed.
Build, TypeScript, lint and whitespace passed; desktop/mobile captures inspected.
No new migration or runtime compatibility path. See [screens and verification](EXTERNAL_LOGIN_UI_R10.md).
Next is phase 4 partner attribution and reporting/KPI separation. Hosted recovery,
staging verification and production release remain separate gates. Nothing pushed
or deployed; client data and hosted sessions unchanged.

## R10 - External login identity and lifecycle backend (phase 3B1, local)

New business accounts and invitations can explicitly link to a same-tenant
external collaborator. Existing accounts remain unlinked; identity is immutable
and cannot become internal, Customer, Manager or Admin. Supervisor responsibility
never supplies access. Multiple named logins share a collaborator identity while
retaining individual explicit profiles, record rules and office grants.

The central resolver and database boundaries exclude external employee/roster/
leave/directory authority and internal team management. Staff profiles, employee
reporting relationships and service eligibility reject external identities.
Private integrity projections allow explicit booking use, without accepting an
employee profile capability in its place. Active-staff totals exclude externals.

Archive atomically suspends linked accounts, expires pending invitations and
commits mandatory audit without credentials/tokens. Restore reactivates neither
accounts nor old links. Existing sessions and credential sign-in are blocked by
fresh account status; explicit activation uses the ordinary account lifecycle.
Migration 131 preserves all existing data after only adding a nullable User link.

108 distinct API checks and four Chrome flows pass, including focused reruns.
Schema validation, build, TypeScript, lint, rollback/preservation and cleanup checks
pass. See [identity/lifecycle contract](EXTERNAL_LOGINS_R10.md). Next is phase 3B2:
dedicated external login-management controls. Attribution remains phase 4; hosted
staging/recovery and production release gates remain. Nothing pushed or deployed.

## R10 - External collaborator directory (phase 3A, local)

Tenant Admin now manages external identities under Users > External collaborators.
Names, stable codes, classification, optional contact/organization display details,
explicit supervisors and archived status are separate from login and employment.
Active same-tenant management accounts are eligible supervisors; unavailable saved
supervisors remain historical until explicit reassignment. No relationship grants
profiles, teams, offices, records or employee status. No KPI population is changed.

The shared platform service rechecks current authority under the tenant security
lock, uses optimistic versions and writes mandatory before/after audit atomically.
Migration 130 adds one security-owned model with forced RLS, immutable identity,
tenant-scoped supervisor integrity, archive-only runtime lifecycle and private
audit copies. All 131 preceding tables/policies are preserved; rollback is tested.
The existing permission resources, scope families and sharing boundaries remain.

69 distinct API/access/resource checks and six distinct Chrome flows pass, including
focused reruns. Build, schema validation, TypeScript and changed-source ESLint pass.
Desktop/mobile screenshots were inspected; the mobile form has no horizontal overflow.
See [directory contract and verification](EXTERNAL_COLLABORATORS_R10.md).
Login linkage and explicit external-account lifecycle remain phase 3B; attribution
remains phase 4. Work is local staging only; hosted recovery/release gates remain.

## R10 - Combined multi-office acceptance (phase 2D8D, local)

The combined native suite exercises onboarding, memberships, multiple managed
teams, exact/company/explicit subsidiary coverage, Restricted sharing, custom
profiles, dated workplaces and creation preferences together. Current module,
team and profile revocation remain mandatory; preferences never change saved
source offices or readable populations. All 178 API/access/resource checks pass
without skips. Historical fixture grant/booking/daily adapters are disabled.
The 129-migration disposable rehearsal and 18 native Inventory checks also pass.
All 18 distinct Chrome flows pass (17 combined plus the corrected journey rerun);
desktop/mobile screenshots were inspected. Build, TypeScript and ESLint pass.

New business logins explicitly save an optional staff profile before assigning
a workplace. The UI explains this step, refreshes after Save, and supports the
existing Manager profile target while retaining staff-only service eligibility.
No account creation, team role or preference silently creates employment or grants.

See [combined acceptance and release inventory](OFFICE_ACCEPTANCE_R10.md).
This is local staging work only. Hosted recovery/deployment gates, phase 3
external collaborators and phase 4 attribution remain outstanding.

## R10 - Self-service creation-office selector (phase 2D8C, local)

Business layouts now expose a searchable/paged creation-office selector beside
the sidebar toggle. Choices use self-service eligibility, not admin directories.
No office is inferred for unassigned users. Explicit clearing is supported;
closed stored preferences remain identifiable without an eligible active caption.
Selection changes only the user's preference/version and mandatory SQL audit,
not memberships, profiles, workplaces, teams or saved/source record offices.

Matching user/tenant tabs refresh only their summary label through a scoped
notification; focus/visibility provide refresh fallback. Open picker/business
drafts keep their captured context. A stale preference save retains its choice
and returns 409 until explicit reload. A real enquiry opened before another
tab's UI switch retains its original header/version and rejects a stale save.
No page/chart/report or business form is remounted by a preference notification.
Existing office-specific views keep their own context; this is not a Read filter.

The self list adds selected-caption resolution within the same permitted source
population as search/count/page. Own context includes its stored creationOfficeId
separately from the active caption. Authority loss clears controls and aborts
pending label reads; delayed success cannot restore stale metadata. Failed choice
loads offer explicit reload. Layout identity requires an authenticated user ID.

Verified: 54 integration checks and six real-sign-in Chrome flows passed. Cases
include cancellation, keyboard/mobile use, paging, scope boundaries, cross-tab
synchronization/conflicts, clearing, closed history, unassigned users, current
revocation, lookup recovery and unchanged source offices/Read. Desktop/mobile
screenshots were inspected. The disposable 129-migration rehearsal and all 18
Inventory native checks passed. Production build, TypeScript, changed-file ESLint
and whitespace passed; no skips count as passes.

Local on staging only: no schema migration, data backfill, hosted write, push or
deployment. Next: combined multi-office workflow and release-readiness review,
then the remaining R10 phases/gates. See [workspace UI contract](WORKSPACE_OFFICE_UI_R10.md).

## R10 - Initial office access in onboarding (phase 2D8B, local)

User creation and invitations now share the office/company/subsidiary/creation
fields with membership administration. Initial grants remain optional; no creator,
manager, team or initial office is copied. Customer/inactive transitions clear
proposed grants. Business role changes retain explicit drafts and revalidate
creation eligibility. Profiles, record limits and workplaces remain separate.

A read-only Tenant Admin initial-office preview uses the same bounded resolver as
existing-user previews. Proposed role/status never changes caller authority.
Responses and validation are keyed to subject/draft/search/page. Actual account
creation and invitation acceptance retain their atomic writers, fresh validation,
mandatory audits and one-use acceptance. No public role/grant override is added.
Validation failures retain drafts; auth denial removes office controls. Transport
failures release the form without retrying account creation or sending an invite.
Dialogs keep their title/actions visible while their fields scroll on mobile.

Verified: 88 integration checks and eight real-sign-in Chrome flows passed.
Cases include exact/company/subsidiary proposals, closed-office rejection and
rollback, role/status clearing, cancellation, untouched/unassigned accounts,
login and office-bound CRM creation, no invented workplaces, one-use acceptance,
transport failures and existing membership/provisioning regressions. Desktop /
mobile screenshots were inspected. The 129-migration disposable rehearsal and all
18 Inventory native checks passed. Production build, TypeScript, changed-file
ESLint and whitespace checks passed; no skips count as passes. Permission fixtures
now declare native office context explicitly, and audit checks bind the returned
version instead of relying on incidental row order. Runtime defaults are unchanged.

Local on staging only: no schema migration, data backfill, hosted write, push or
deployment. Next: phase 2D8C self-service creation-office selection, followed by
R10 release/recovery gates. See [onboarding UI contract](OFFICE_ONBOARDING_UI_R10.md).

## R10 - Tenant-admin office membership editor (phase 2D8A, local)

Business user details and Users row actions now expose Office access for Tenant
Admin. Specific offices and company grants remain distinct; subsidiary coverage
is explicit per company. Active creation-office choices resolve from the draft,
with bounded search/paging and independently scoped selected captions. Closed
grants retain historical labels. Administrator oversight remains tenant-wide;
memberships do not alter action profiles, teams, workplace placement or approvals.

The read-only POST creation-choice preview validates proposed grants without
saving a policy, version, preference, audit or intermediate access. Saves retain
the existing transactional mandatory audit and optimistic version. Cancel leaves
stored state unchanged; 409 preserves the draft and requires explicit discard /
reload, and 403 clears editing controls. Picker opening preserves the current
page; actual search changes reset paging.

Verified: 30 membership/preview integration checks and three real-sign-in Chrome
flows passed. Cases include explicit descendants, future offices/reparenting,
closed history, foreign/malformed input, revocation, off-page labels, dirty
cancellation, concurrent edits and unchanged staff/profile assignments. Desktop /
mobile screenshots were inspected; mobile footer controls remain in viewport.
The disposable 129-migration rehearsal and all 18 Inventory native checks passed.
Production build, TypeScript, changed-file ESLint and whitespace checks passed.
No skips count as passes. See [editor contract](OFFICE_MEMBERSHIP_UI_R10.md).

Local on staging only: no schema migration, data backfill, hosted changes, push
or deployment. Next: phase 2D8B initial office access in creation/invitation
forms, then the self-service creation-office selector and R10 release gates.

## R10 - Executable ownership contracts (phase 2D7C, local)

One resource registry now binds the existing scope families to canonical roots,
children, inherited sources, personal/composed views and explicit split resources.
All 50 permission resources and 131 Prisma models are accounted for; 11 models
are explicitly infrastructure. New resource/model additions require registration
at compile time. Native RLS, source adapters and business rules remain authority;
source links never confer parent browsing or field/model query permissions.

Scope families, sharing targets/model/module definitions and simple audit family
requirements consume the same contracts. Reviewed baseline metadata proves their
previous authorization values are preserved. The application has no second static
scope map or runtime migration override. Profile/record-limit screens explain
ownership; ALL is labelled All accessible records without changing its stored
value. The permissions table retains readable descriptions within local scrolling.

Verified: 46 contract/profile/sharing/audit checks, 25 native multi-office checks,
15 focused unit/access checks (overlapping suites), and one real-sign-in Chrome
flow across desktop/mobile. Unsaved scope drafts leave persisted permissions and
assignments unchanged. Schema tests cover forced RLS on business models, native
office identities/FKs and canonical ancestry. The 129-migration disposable
rehearsal and all 18 Inventory native checks passed. Production build, TypeScript,
changed-file ESLint and whitespace checks passed; screenshots were inspected.
No skipped checks count as passing.

Local on staging only: no migration, data rewrite, push, deployment or hosted
client changes. Workspace controls remain gated. Next is phase 2D8A, Tenant Admin
office-membership UI, then provisioning/invitation wiring and the self-service
creation-office selector. See the
[ownership contract and readiness review](RESOURCE_OWNERSHIP_R10.md).

## R10 - Composed audit report scope (phase 2D7B, local)

A closed event-family registry now defines shared, native source, composed and
security report boundaries. Specific prefixes override parents even when their
module/action is unavailable; unregistered families stay hidden for all roles.
Stock events now appear for authorized reviewers within their permitted offices.
Existing CRM composed-report audiences and fully authorized reservation review
are retained; current native sharing/office/private-history policies still apply.

Audit reads acquire the shared Tenant security row lock, then resolve current
account/profile authority in Read Committed. Counts and paged headers use one
statement snapshot, including concurrent modules outside the scheduling lock.
List/detail share one family/source scope; detail credentials remain redacted.
Audit and coupon screens share tenant date formatting, with tenant-calendar
filters, explicit date basis and stale result clearing. No audit export exists;
unknown list selectors cannot request an unbounded snapshot response.

Verified: 23 audit/access checks, nine coupon report regressions and one real
synthetic-sign-in Chrome flow across desktop/mobile, including revoked-office
reload/recovery. The 10,000-row fixture used eight statements and no snapshot
payloads in lists. The disposable 129-migration rehearsal and 18 Inventory native
checks passed. Production build, TypeScript, changed-file ESLint and whitespace
checks passed; desktop/mobile/detail/empty screenshots were inspected. No skipped
checks count as passing.

Local on staging only: no push, deployment, hosted migration or client data
changes. Phase 2D7C still needs the consolidated executable ownership registry
and workspace/user controls readiness review. See the
[audit report contract](AUDIT_REPORTS_R10.md) and
[current resource inventory](RESOURCE_BOUNDARIES_R10.md).

## R10 - Booking-source coupon report (phase 2D7A, local)

The coupon report now derives both views, absence tests and totals from readable,
non-canceled saved bookings. It cannot classify directory-only or hidden-office
customers as non-users, nor leak their codes/counts/latest-use dates. Explicit
office filtering narrows source Read; closed-office history remains readable and
creation-workspace preferences do not change report scope. Tenant-calendar date
boundaries and display replace browser/UTC assumptions; labels disclose the
booking-creation date basis and scoped absence semantics.

The module service reauthorizes after acquiring the shared tenant operation lock,
so a queued reader sees committed security changes. Native source/child RLS still
applies. Loading/errors clear old report data; reset recovers from a revoked
explicit office. No migration or client-data rewrite was needed.

Verified: nine new report integration checks, 85 Inventory/booking regression
checks and one real-sign-in Chrome flow across desktop/mobile. The disposable
129-migration rehearsal and its 18 Inventory native/preservation checks passed.
Production build, TypeScript, changed-file ESLint and whitespace checks passed;
desktop/mobile/filter screenshots were inspected. No skipped checks count as
passing. Evidence remains local under tmp/industry-release and test-results.

This phase is local on staging, without push, deployment or hosted data changes.
Phase 2D7B still needs the composed audit/report scope review and family registry;
workspace UI and collaborator release gates remain pending. See the
[report office contract](REPORT_OFFICES_R10.md).

## R10 - Inventory office-stock runtime cutover (phase 2D6B2, local)

The phase 2D6B1 candidate is promoted to migration 129 with matching Prisma,
services and forms; the old pending SQL is retired. Shared catalogue definitions
remain tenant-wide, while count/cost/reorder values are office balances. Product
lists/details/sorting, stock corrections and dashboards use explicit permitted
offices. Purchases and booking stock use their immutable saved source offices;
private allocations and deferred proofs prevent duplicate or missing posting.

New forms capture office/preference version; corrections use saved stock versions.
Office labels/filters and closed-office controls follow Inventory Read directly.
Minimal purchase/booking financial projections preserve saved labels, product
lines and prices without delegating catalogue access or current stock. Two child
tenant policies now use canonical ancestry; unrelated policies/functions/grants,
old source values and audit contents survive the rehearsed conversion. Archive
is separate from Edit and retains zero-count office configuration. Sample tools
use ordinary authorized posting and preserve quantities on repeat runs.

This work is local on staging. No hosted migration, client data change, push or
deployment is included. Remaining operational/report/workspace integration and
external collaborator release work remain pending. See the current
[Inventory stock contract](INVENTORY_STOCK_R10.md).

Verification passed: 18 migration/native checks, seven multi-office API checks,
85 Inventory/booking and 176 broader scheduling/workforce regression checks
(overlapping suites), plus two real-sign-in Chrome flows. Stock/source-office/
stale-draft/dashboard screenshots were inspected. Production build, TypeScript, changed-file
ESLint and whitespace checks passed. No skipped checks were counted as passing.

## R10 - Inventory office-stock migration rehearsal (phase 2D6B1, local candidate)

A pending native cutover separates shared catalogue identity from office balances,
costs and reorder settings. It preserves authoritative saved quantities once in
the initial office, without reconstructing or duplicating incomplete history.
Canonical booking/receipt allocations and native commands prevent source-office
mistakes and receipt replay; ordinary runtime writes cannot forge stock history.
Count corrections use stock versions, deferred proofs require coherent source
posting, and stock audits are mandatory in the same transaction. Closed offices
retain Read and reject changes; permission checks run after the shared lock.

This SQL remains outside the deployable migration directory. Active Prisma,
services and UI are unchanged and stock is still tenant-wide in the application.
The next phase, 2D6B2, must switch services/schema/forms/choices/dashboards and
promote the candidate together, then verify API and browser flows. No runtime
compatibility adapter, hosted database change, push or deployment is included.
See [Inventory stock contract](INVENTORY_STOCK_R10.md) for the pending source,
rehearsal command and remaining cutover requirements.

Verification: 18 candidate native/migration checks and 85 unchanged active
Inventory/booking regression tests passed. Preservation/forced rollback covers
all 128 prior tables and existing policies/functions/grants. TypeScript,
changed-file ESLint and whitespace checks passed. This candidate has no UI to
browser-test yet.

## R10 - Inventory write and audit foundation (phase 2D6A, local)

Inventory category/supplier/product/purchase writes now refresh current access
inside a shared, serialized transaction, after source locks. Secondary Archive and
receipt stock Edit checks use current state. Mandatory audits commit with source,
relations, receipt quantities and stock movements; audit failure rolls everything
back. New opening stock and manual count corrections append signed movements.
Repeated/concurrent receipts preserve cumulative quantities without double counting.
Purchase numbers and duplicate checks are allocated under the same write lock.

Inventory, nested booking stock, scheduling and security operations share the
existing native lock through a common platform transaction primitive. Existing
client data and permissions are unchanged; no schema/data migration or hosted work
is included. Verification passed: 85 Inventory/booking tests and 176 broader
scheduling/booking/workforce checks, without skips (198 distinct tests across
overlapping suites), plus real-sign-in Chrome. Stock/audit/revocation assertions
passed and its screenshot was inspected; build, TypeScript, lint and whitespace
checks passed. Stock is still tenant-wide. Native office balances, purchase/movement
ownership, source-office reads and UI alignment remain for phase 2D6B. See the
[Inventory stock contract](INVENTORY_STOCK_R10.md).

## R10 - Booking staff choices and office filters (phase 2D5B, local)

Appointment/booking forms now use paged staff choices under their own permissions,
without a generic tenant-wide staff directory or a 100-person cap. Creation uses
captured office/version; edits resolve the saved source. Each service line supplies
its actual proposed/saved window, and transferred assignees remain explicit saved
selections rather than being silently removed or offered as eligible new choices.
Search, counts, selected labels and paging share the same native boundary.

Office filters narrow both list and calendar reads; browse staff come from readable
sources. Closed offices remain discoverable for historical reads. The list shows
source offices and suppresses closed-office mutations. Requests cancel superseded
loads and reject late responses; calendar loading now follows all result pages.
Standalone booking timestamps follow the tenant time zone.

Migration 128 adds lookup functions only. Rollback/application preserves every
prior row, policy, function and grant; no hosted or client data changed. Native
ownership/availability guards remain independent of picker responses. Remaining
inventory/operational/report/workspace and external-collaborator release work is
still pending. Verification: 16 native tests (including 105 staff), 176 booking/
workforce regressions and one real-sign-in Chrome flow passed without skips.
Retained-staff and office-filter screenshots were inspected; build, TypeScript,
lint and whitespace checks passed. Calendar drawing remains under its existing
disabled license feature flag and was not visually tested. See [booking choices contract](APPOINTMENT_OFFICES_R10.md).

## R10 - Appointment office ownership (phase 2D5A, local)

Appointments and booking orders now have immutable tenant/office identities.
Financial children and linked appointments inherit their order's office; native
restrictive policies protect lists, details, invoices and audit history. New forms
capture office/version for preflight and final save; edits retain their source.
New/moved bookings require dated workplace and office-grant coverage. Hidden
availability and global coupon limits use private projections, never ordinary
source visibility. Bulk audits partition identifiers by office. Closed offices
remain readable/exportable and reject changes/email delivery.

Migration 127 backfills initial offices and infers missing tenants only from
agreeing native relations. It aborts inconsistent historical links and preserves
saved financial/branding values, IDs, timestamps, permissions and assignments.
The complete migration and forced rollback have been rehearsed locally against
all 128 preceding tables, policies and function grants. Verification passed: 11
native office tests, 176 private-availability/booking/workforce regressions and
one real-sign-in Chrome scenario, without skips. Draft/source-office screenshots
were inspected; final build, TypeScript, lint and whitespace checks passed. No hosted database or
client data changed. Phase 2D5B appointment staff selectors and remaining inventory,
operational/report/release checks remain pending. See
[appointment office contract](APPOINTMENT_OFFICES_R10.md).

## R10 - Workforce staff choices (phase 2D4C2, local)

Schedule assignments and recurring creation/assignment now use a shared paged,
searchable staff lookup. New choices follow captured office/version, mode and
full-window workplace coverage; edits resolve their saved source office. Saved
assignees remain explicit selections even after transfer/archive and are never
silently removed. Browse filters use readable source records, not a tenant-wide
directory. Shifts no longer delegates staff lookup to the generic directory.
Roster drafts keep the clicked staff member fixed; other staff are chosen through
another permitted roster row. Mutation coverage and booking guards remain intact.

Migration 126 adds lookup functions only; prior tables, policies, functions and
grants are unchanged. All work is local and unreleased. No hosted database or
client data was changed. Appointment ownership and remaining operational/release
checks remain prerequisites. Local verification: 17 native/core checks and seven
real-sign-in Chrome scenarios passed without skips. Migration rollback/application
kept all preceding rows/policies/functions/grants exact; production build, TypeScript,
changed-file ESLint and whitespace checks passed. Picker/source-office form
screenshots were inspected. See [staff choice contract](WORKFORCE_STAFF_CHOICES_R10.md).

## R10 - Office-scoped roster browsing (phase 2D4C1, local)

Roster staff search/counts/paging now follow readable dated workplaces and saved
history. Personal history Read survives office revocation; only admins discover
completely unplaced profiles. Live hours use a neutral office/date-bounded
projection over protected timing and private leave availability. Hidden source
configurations cannot fabricate Off days, and no hidden source names, IDs or
leave causes enter the response. Past bounds/minutes remain frozen.

Transfer dates outside the viewer's offices, unplaced dates and missing history
have explicit unknown states and null minutes. Closed offices remain readable
and cannot advertise edits. Grid/calendar consume the same day projection; the
roster's duplicate timing adapter and unused source reads are removed. Reads
are explicitly paged/searched; stale or failed responses cannot retain old hours.
Migration 125 adds projections only, with forced rollback and exact preservation
of all 128 prior tables, policies, source functions and grants.

Date-bound assignment pickers remain phase 2D4C2, followed by appointment ownership
and remaining operational/release gates. This is local and unreleased: nothing
pushed, migrated on a hosted database or deployed. Client data is unchanged.
Local verification: 11 native roster Read and 176 existing integration checks
passed, plus two real-sign-in Chrome scenarios for hidden-source hours, scoped
107-person paging, transfer masking, revocation and tenant-day frozen history.
The existing daily-override Chrome workflow also passed; form/grid screenshots
were inspected. Unused browser timing helpers were removed, and all 15 workforce
rule checks passed again. Calendar remains feature/license gated.
Production build/TypeScript, changed-file ESLint and whitespace checks passed.
See the [roster Read contract](ROSTER_READ_R10.md) for evidence and limits.

## R10 - Daily roster offices (phase 2D4B3B2, local)

Daily Flexible slots and daily overrides now have immutable tenant/office
ownership and office-scoped Read, writes and audits. New dates use captured
workspace office/version; edits retain source offices and matching slot IDs.
New staff/date selections require dated workplace coverage. Closed offices keep
Read and reject writes. Edit can shorten a slot list; clearing its final slot
requires Archive. Bulk override audits separate each office's rows.

Protected bulk week-off selection follows dated workplaces, explicit assignments
and office-local defaults without revealing hidden source identities. Effective
time and history match daily source offices to dated workplaces, preserving
precedence, booking checks and frozen evidence. Explicit past daily corrections
retain replace-only-affected-dates behavior. Migration 124 adds root/audit ownership
once, with no runtime initial-office fallback or tenant-specific adapter. Rollback
and preservation of all 128 preceding tables/policies are rehearsed locally.

All 18 native daily checks, 91 preceding workforce boundary checks and 176 broader
regressions pass without skips, including the full historical 366-date correction.
Build, TypeScript, changed-file lint and whitespace checks passed. The real Chrome
workflow passed; override editor and roster screenshots were inspected.

Workforce selectors and roster alignment are next; appointment ownership and
remaining operational/release gates still follow. Nothing pushed, migrated on a
hosted database or deployed; client data is unchanged. See the
[daily roster office contract](DAILY_ROSTER_OFFICES_R10.md).

## R10 - Flexible weekly/recurring plan offices (phase 2D4B3B1, local)

Weekly plans and recurring patterns now have immutable tenant/office ownership,
with inherited child and audit boundaries. Creation and clone forms capture the
workspace office/version; edits retain their source. New/expanded/activated windows
require complete dated-workplace coverage. Hidden cross-office overlaps fail
without silently retiring records. Read, actions, activation and office grants are
independent; closed offices retain Read and reject changes. Clone audit identities
stay within each office. Protected effective-time/history selection follows dated
workplaces without exposing hidden sources. Existing frozen history is unchanged.

Migration 123 backfills roots/audit ownership once, without a runtime initial-office
fallback or tenant exception. Forced rollback and exact preservation of 128 prior
tables, excluding only explicit ownership metadata, are rehearsed locally.
Daily slots and daily overrides are the next slice (2D4B3B2); bulk week-off
selection, selectors, appointments and operational release checks remain pending.
Seven nested tenant policies use bounded ancestry to avoid recursive parent-policy
expansion; tenant and office enforcement remain separate. All 91 focused and 176
broader regression checks pass without skips. The real Chrome workflow passed;
form/list screenshots were inspected. Build, TypeScript and changed-file lint
passed. No push, hosted migration, deployment
or client-data change. See the
[Flexible plan office contract](FLEXIBLE_PLAN_OFFICES_R10.md) for current bounds.

## R10 - Protected effective working time (phase 2D4B3A, local)

Booking and before/after plan checks now use one protected timing adapter for
Standard, Flexible and daily-override precedence. Hidden source plans, breaks and
unavailable overrides remain effective; disabled Shifts cannot erase hours for an
independently authorized active booking consumer. Returned slots contain timings
only, without source IDs, labels, office identities or off-day causes. Approved
leave remains a separate protected check. Existing Standard rotation and dated
workplaces remain effective, and Flexible selection reuses history's canonical
helper. Separate ordinary-source timing adapters are removed without aliases.

Migration 122 adds a function only; forced rollback and exact preservation of all
128 preceding tables, policies and canonical source functions are verified. Native
Flexible/override office ownership, bulk week-off selection, selectors and audits
remain next; operational isolation is not complete. Nothing pushed, migrated on a
hosted database or deployed. See the [effective working-time contract](EFFECTIVE_WORKING_TIME_R10.md)
for behavior, bounds and verification evidence.

## R10 - Standard schedule offices (phase 2D4B2, local)

Standard schedules now have immutable office ownership, inherited by their blocks
and staff assignments. Defaults are unique per office and follow each employee's
dated workplace; changing the CRM creation preference never moves working hours.
Unplaced profiles receive no invented default. Assignment intervals require whole-
window workplace coverage; unchanged edits preserve IDs and existing participants.
Source Read, write actions, Shifts activation and office grants remain independent.
Closed offices retain historical Read and reject changes. Captured creation context
rejects stale forms rather than silently rerouting them. Audit copies share the
source office boundary.

Office-owned roster history is written only through a bounded canonical database
writer, independently of ordinary source schedule Read. Shared-template edits
preserve hidden-office history; private leave evidence remains separate. Existing
anchors and frozen values are retained. Migration 121 verifies forced rollback and
exact preservation of all 128 preceding tables except explicit ownership/audit
metadata. No runtime initial-office fallback, tenant override or legacy adapter.

All 63 native schedule/workplace/leave/working-time checks, all 176 broader
regressions and the real Chrome workflow pass without skips. Form and scoped-list
screenshots were inspected. Final build, TypeScript, changed-file lint and
whitespace checks passed. Evidence is recorded in the linked contract. No push, hosted migration,
deployment or client-data change. Flexible plans, overrides, appointments and the
remaining operational selectors are still release prerequisites. See the
[Standard schedule office contract](STANDARD_SCHEDULE_OFFICES_R10.md).

## R10 - Protected Standard working time (phase 2D4B1, local)

Standard booking and plan integrity now use a protected timing projection instead
of ordinary schedule queries. Hidden assignments retain precedence over visible
defaults; hidden defaults remain effective. Rotation anchors, monthly week-offs,
assignment boundaries and breaks are preserved. Returned timings contain no source
IDs or labels. Successful availability carries no template identifier.

Shared-template edits check booked staff in bounded pages rather than infer impact
only from visible assignments. Existing bookings on hidden schedules block an
incompatible template edit with atomic rollback. Current account/tenant status,
profile Read rules and an active legitimate consumer are checked on every batch;
source-module deactivation does not erase hours for an authorized booking consumer.

Pending migration 120 adds functions only and preserves all 128 preceding tables
and policies exactly, with verified forced rollback. All 12 focused checks, 176
workforce/appointment regressions and the real Chrome workflow passed. Final build,
TypeScript, targeted lint and whitespace passed. This is workflow verification,
not a visual UI claim. No push, hosted migration, deployment or client-data change.
Native schedule/assignment office identity, office-specific defaults, independent
history capture and remaining operational boundaries are still pending. See the
[Standard working-time contract](STANDARD_WORKING_TIME_R10.md).

## R10 - Dated staff workplaces (phase 2D4A, local)

Staff scheduling profiles now have explicit dated workplace assignments, separate
from office grants and CRM creation preferences. Transfers preserve prior windows;
future cancellation retains its row and restores the predecessor. Captured policy
versions reject stale forms. Source/destination authority and current Shifts
profiles are checked under scheduling and tenant security locks. Active/future
explicit plans and bookings block changes, including work hidden from the caller.
Changes and required before/after audit commit atomically; audit failure rolls back.

Forced RLS and bounded projections protect placement history and audit copies.
Personal history survives office-grant revocation; other readers need source-office
access. Workplace controls appear on Staff eligibility and individual-staff roster
views. They grant no access and do not yet select an office-specific schedule default.

Pending migration 119 preserves all 126 preceding tables exactly, including existing
assignments, private history, IDs, timestamps and grants. Existing profiles receive
one initial-office placement with an unknown historic start; new profiles require
explicit assignment. There is no runtime initial-office or CRM preference fallback.
19 focused checks and 176 scheduling/appointment regressions passed locally. Final
browser and build evidence is recorded in [the workplace contract](STAFF_WORKPLACES_R10.md).
Native Shifts plan/default ownership and office-aware working-time integrity remain
next; operational office isolation is incomplete. No push, hosted migration,
deployment or client-data change.

## R10 - Leave office ownership (phase 2D3, local)

Leave requests persist immutable office identity. New forms capture the shared
creation-office version; submission, staff-profile creation and mandatory audit
commit under the scheduling lock. Personal Read survives office transfer, while
reviewers need their existing configured relationship, profile and source office.
Closed-office reviewer writes fail without removing historical reads. Audit copies
and notification eligibility follow current source access.

Private leave IDs, labels and reasons moved out of generic roster history into
StaffRosterLeaveSnapshot. Forced RLS protects the private child. Canonical database
hydration keeps hidden approved leave unavailable without returning private fields
to the scheduling writer. Authorized history responses reconstruct saved evidence;
others receive generic unavailable time. The native office registry includes leave.

Pending migration 118 has tested rollback, policy restoration and exact history
reconstruction across all 125 preceding tables, including frozen labels/reasons.
Only documented ownership metadata, missing-tenant normalization and private-field
storage change; IDs, timestamps and grants remain. All 14 office checks, 176
regressions, notification unit checks and the real Chrome stale-form/save/transfer
flow passed. Its completed screenshot was inspected. Schema validation, build,
TypeScript, targeted lint and whitespace passed. No push, hosted migration,
deployment or client-data change. Native Shifts/bookings/purchasing ownership,
stock boundaries, selectors and workspace controls remain release prerequisites.
See [the leave ownership contract](WORKFORCE_OFFICE_OWNERSHIP_R10.md).

## R10 - Private booking integrity (phase 2D2, local)

Appointment creation, edits, bulk moves, order suggestions, leave approval,
plan previews and scheduling-mode/plan guards use shared private booking
projections. Hidden appointments still block incompatible changes; conflict
flags/counts and paged busy intervals disclose no appointment/customer IDs or
service details. Exclusions require source resolution through ordinary access.
Resolution details retain current Read checks and RLS, after mutation rollback.
Current identity, profiles, Read limits and activation are rechecked. Existing
scheduling locks, action authorization, assignments and audit/history remain.

Pending migration 117 adds functions only. Rollback and exact comparison preserve
all 125 preceding tables. All 176 regression checks and real Chrome source-denial,
double-booking and plan-rollback checks passed against the final build. The suite
also verifies paging all 201 visible resolution records for one busy interval.
Build, TypeScript, targeted lint and whitespace passed. No visual UI verification
is claimed. No push, hosted migration, deployment or client-data change. Native
operational office ownership, personal/history rules, stock boundaries and office
controls remain release prerequisites. See [scheduling integrity](SCHEDULING_PRIVACY_R10.md).

## R10 - Private scheduling availability (phase 2D1, local)

Shared appointment and shift-plan integrity checks use a tenant-bound date-only
projection for approved leave. Hidden source records or disabled Leaves still
block bookings, without exposing request IDs, reasons or classifications.
Current actor status, profiles, read rules and module access are rechecked;
authorization failures cannot be interpreted as free time. Business actions,
assignment targets and source-record access retain their own authorization.

Pending migration 116 preserves every row in all 125 preceding tables; forced
rollback and exact comparison passed. All 163 regression checks and a real Chrome
authenticated booking flow passed, along with build, TypeScript and targeted lint.
No visual UI verification is claimed. No push, hosted migration, deployment or
client-data change. Native operational office ownership, remaining conflict paths,
personal/history rules, stock boundaries and office controls remain release
prerequisites. See [the scheduling privacy contract](SCHEDULING_PRIVACY_R10.md).

## R10 - Invitation onboarding (phase 2C, local)

Tenant-admin invitations carry explicit profile/rule/office proposals and offer
email or link delivery. Acceptance creates a new account only, rechecks the
current inviter and proposal, and commits account/grants/audit/token use together.
Existing credentials and memberships are never overwritten. Revocation is
confirmed and shares the tenant lock with acceptance; replay and racing requests
are rejected. Forced RLS protects invitations and their security audit copies.
Links retain the forwarded tenant origin rather than the internal listening host.

Pending migration 115 preserves all 125 preceding tables after excluding only
the new proposal column, including populated pending and accepted invitations.
Rollback, 76 integration checks, real Chrome onboarding/sign-in/CRM creation and
replay denial passed. Desktop/mobile screenshots were inspected. Build,
TypeScript, whitespace and targeted lint passed (one existing inline warning).
No push, hosted migration, deployment or client-data change. Operational office
ownership, selectors and user/workspace controls remain release prerequisites.
See [the invitation contract and verification](INVITATION_ONBOARDING_R10.md).

## R10 - Account provisioning backend (phase 2C, local)

Direct user creation accepts explicit office/company memberships through the
same fresh, versioned transaction writer as membership administration. Account,
profiles, grants and mandatory audit commit together; omitted office access gives
no membership or preference. New tenant administrators receive their new initial
office as explicit bootstrap data, without company/descendant grants. Bootstrap
rechecks current platform/organization authority and cannot replace a policy.

52 provisioning, membership, user and tenant integration checks and the real
Chrome flow passed. New staff and tenant admins created enquiries in their
persisted offices; an invalid switch was rejected and revocation hid records.
Build, TypeScript and changed-file lint passed. No new migration, GitHub push,
hosted deployment or client-data change. Invitations, operational ownership,
selectors and office controls remain release prerequisites before collaborators.
See [the account provisioning contract](OFFICE_PROVISIONING_R10.md).

## R10 - Hosting storage optimization (2026-10-25)

37 obsolete Vercel deployments were removed while active aliases, current
targets and rollback candidates were preserved. Project build filters now keep
main in production and staging in staging. The database-free routing proxy and
PostgreSQL-only Prisma packaging reduce retained function size substantially.
Eight targeted checks, isolated packaged-client PostgreSQL queries, real Chrome
authentication/isolation/status checks, build, TypeScript and lint passed.

The hosting-only staging deployment is dpl_EHNXg5BRZVXQft9paiVbkSbR2JQt,
from its existing hosted baseline c2d0a9e. The hosting-only production release
is dpl_FdMekGVQcdDYNqegF8cy58rAJq2a from baseline 160becb. Production login
and tenant administration, plus staging login and CRM/project reads passed. No
GitHub push or database migration ran. Both deployed proxies are 0.36 MiB. Pending R10 features and migrations remain local. Retention changes
still require saving in the Vercel dashboard; deletion does not erase accrued
usage. See [hosting controls and release evidence](HOSTING_STORAGE.md).

## R10 - Sales office ownership (phase 2B, local)

CRM enquiries/opportunities/activities, projects, import batches and plan launches
now have immutable native office ownership. Quotations, orders, financial children,
project units, sharing metadata and audit/history inherit their canonical source
boundary. Existing profiles, record rules, activation and Restricted privacy remain
mandatory. Stale creation forms return a conflict rather than changing offices.

Pending migration 114 preserves all 125 preceding tables after excluding only the
new fields; owners, timestamps, grants and frozen snapshots remain unchanged.
Rollback, 25 office-record tests, 22 membership tests, real Chrome form/session
checks and the existing ERP suite (258 passed, two historical-only skips) passed.
CRM regression: 136 passed/two skips; sales: 61; teams/import: 30; sharing: 13.
Build/TypeScript and changed-file lint passed (one existing fixture warning).
The 10,000-value typed filter completes in bounded queries without a timeout increase.

This milestone remains local on staging: no push, hosted migration or deployment.
Operational families, provisioning, assignment selectors and workspace controls
are still release prerequisites. External collaborator logins follow in phase 3.
See [Sales office ownership](SALES_OFFICE_OWNERSHIP_R10.md) for the boundary and
remaining release contract.

## R10 - Office membership and context backend (phase 2A, local)

The shared backend supports exact-office and company grants, explicit subsidiary
coverage, versioned creation-office preference, fresh revocation and audit.
Closed offices leave creation choices while retained historical eligibility is
separate. Membership grants no profile action or business-record access by itself.
Tenant Admin retains security oversight; Manager labels confer no office scope.

Pending migration 113 backfills existing accounts into their initial office as
ordinary grant data, preserving all 122 preceding tables exactly. Rollback,
forced RLS, cross-tenant foreign-key failures and maintenance cleanup passed.
Twenty-two integration tests and the authenticated real-Chrome API flow passed;
258 existing ERP access checks passed with two historical-only skips. Build,
TypeScript, schema validation and changed-source lint passed.

Phase 2B still must bind native office ownership, source rules, every module/API,
reports and restrictive RLS before exposing office controls or releasing office
isolation. Existing business access remains R9; this is not that release. No
push, hosted migration, deployment or client-data changes.
See [membership backend and release boundary](OFFICE_MEMBERSHIP_R10.md).

## R10 - Company and office directory foundation (local staging branch)

Tenant administrators can manage industry-neutral companies, subsidiaries and
offices under Settings. Fresh authority, tenant isolation, hierarchy/cycle guards,
immutable identities, archival constraints, optimistic concurrency and mandatory
audit are enforced by the shared platform service and forced RLS. Platform
Organization remains separate. Company/office business-record scope and external
collaborator logins are subsequent phases; existing module access stays in effect.

Pending migration 112 creates the initial company/office pair and bootstraps new
tenants atomically. Its rollback and exact preservation of all 120 preceding
business tables passed on synthetic local data. Fifteen foundation tests passed;
258 ERP access regressions passed with two historical-only skips. The real-Chrome
flow passed and desktop/mobile screenshots were inspected. Build, TypeScript,
schema validation, changed-source lint and whitespace checks passed. Maintenance
tenant cleanup was corrected and verified without relaxing normal deletion rules.

Changes remain local on staging: no push, hosted migration, deployment or client
data changes. See [R10 phases and contract](COMPANIES_COLLABORATORS_R10.md).
Earlier entries below describe the preceding releases.

## R9 - Access controls verified on hosted staging (2026-10-25)

Application c2d0a9e is live on ls-erp-staging.vercel.app with migrations 108-111.
An encrypted staging backup was restore-tested and all four migrations rehearsed
before cutover. Existing record IDs, owners, memberships and financial data were
preserved; four existing QA accounts retained identical source visibility.

40 distinct hosted scenarios passed across access/sharing, CRM, projects, catalog,
orders/finance, bookings, inventory/services, leaves/shifts, import, custom fields,
branding and PDF storage. Twenty-six page/mobile checks passed. An admin personal-
leave redirect was corrected and its regression plus eight operational workflows
passed on the final deployment. A populated-source runtime RLS probe also passed.
42 temporary QA tenants were archived and their temporary hosts removed. Original
staging tenant statuses/aliases were preserved. Production remains unchanged.

Deployment used isolated local commit archives; no GitHub branch was pushed.
See [the hosted verification report](STAGING_ACCESS_VERIFICATION_R9.md) for scope,
results and release evidence. Earlier local entries below are historical.

## R9 - Selected sharing and Restricted visibility (local staging)

Tenant administrators can share supported records with selected users/teams as
Read only or Read and edit. Normal retains existing visibility; Restricted limits
ordinary tenant-wide managers to responsibility/selected grants while preserving
tenant-admin oversight. Profiles, None rules, activation, native action limits and
source privacy still apply. CRM, project inheritance, quotations and orders share
the same mechanism; order financial children inherit it. Flat multi-team management
remains; nested team trees are deferred. Operational scheduling/purchasing retain
their registered adapters without per-record sharing in this release.

Migration 111 preserves all 117 prior business tables and leaves existing records
Normal. Restrictive RLS covers source copies/history; minimal item availability
remains authoritative when an order is private. Enquiry conversion requires source
Edit and opportunity Create. No runtime compatibility flags or tenant overrides.

Local verification: sharing 13 passed; ERP access 258 passed / 2 historical-only
skips; CRM/configuration 136 passed / 2 historical-only skips; financial 61 passed;
teams/import 30 passed; existing CRM units 60 passed; policy/notification units 10
passed; real-Chrome access/sharing 15 passed with screenshots inspected. Build,
TypeScript and changed-source lint pass. A loaded parallel run hit the existing
five-second workforce transaction timeout; the quieter full rerun passed without
changing runtime timeouts. Database evidence is disposable/synthetic only.

Pending migrations 108-111 and code remain local. No push, deployment, hosted
migration or client-data changes. See [sharing contract and verification](RECORD_SHARING_R9.md).
Earlier milestone entries below describe the preceding implementation.

## R9 - Resource/action access standardization (local staging)

Existing modules now use composed profile grants and permission-keyed per-user
record limits. Staff/Manager labels no longer impose business action ceilings;
Tenant Admin retains security administration. Reads bound each action, with
shared server and UI adapters for secondary actions and source privacy.
Migration 110 converts former scopes and authority into ordinary rule data and
removes the old columns; no runtime fallback or tenant override remains.
Production is unchanged. See [current contract and verification](ACCESS_STANDARDIZATION_R9.md).
Earlier R9 entries below describe the preceding milestones, not the final contract.

## R9 - Composable module profiles verified locally

Users can combine module access profiles. Active profiles add action permissions;
record scopes live in a separate per-user policy and do not expand when an
unrelated profile is added. Future module templates derive from the shared
resource registry. Migration 109 preserves existing grants/scopes and replaces
implicit account access with explicit frozen grants for existing users. New
Staff/Manager accounts need profiles. Local ERP, financial, import and real-Chrome
checks pass. Production is unchanged; no R9 migrations or code are deployed.
See [profile contract, usage and verification](ACCESS_PROFILES_R9.md).

## R9 - Shared teams and ERP access foundation (local verification)

Business teams are now independent of CRM, with separate sales/project scope
controls, project-team assignments and a team filter in Activity overview.
The migration preserves team identifiers, membership, existing sales scopes and
forced RLS. Existing project authority is the default. Operational modules retain
their explicit native policies; team membership never grants leave approval.
Production is unchanged. See [R9 access model](ACCESS_MODEL_R9.md) for the resource
matrix, migration and verification status.

## R7.5 - Collection follow-ups verified on staging (2026-10-23)

Receivables now link to existing Activities for owners, dates, calls, outcomes,
notes and chained follow-ups. Pending work appears beside the balance. Financial
access remains separate from activity assignment; settlement stops new collection
work without deleting history. Migration 106 preserved 22 checked tables. Staging
ed30240 passed 59 integration, 41 architecture/access and three hosted workflows;
desktop/mobile screens and runtime RLS/audits were verified. Production is unchanged.
See [collection rules and verification](COLLECTION_FOLLOW_UPS_R7.md).

## R7.4 - Receivables overview verified on staging (2026-10-23)

Sales Orders now includes a permission-gated Receivables overview with search,
balance/currency filters, database pagination and separate currency ageing totals.
Current ownership/team scope applies to rows, counts and summaries. No migration
or existing balance changes were required. Staging f727d8c passed 55 integration
and 41 architecture/access checks plus hosted overview/payment workflows; desktop
and mobile screenshots were inspected. Production remains unchanged. See
[overview rules and verification](RECEIVABLES_OVERVIEW_R7.md).

## R7.3 - Order receivables verified on staging (2026-10-23)

Optional receivables now support frozen schedules, partial payments, corrections
and full-refund records on confirmed Sales Orders. Known extra charges are
included; pending charges block opening. Paid orders cannot be cancelled until
payments are resolved. Migration 105 preserved 15 existing tables. The isolated
suite passed 52 integration and 40 architecture/access checks; all three hosted
QA workflows passed. Runtime RLS, audits and desktop/mobile views were verified.
Production is unchanged. See [scope and verification](RECEIVABLES_R7.md).

## R7.2 - Unit reservations verified on staging (2026-10-23)

Staging commit 1b1f195 is deployed and verified: expiring unique-unit holds, allocation on
confirmed orders, reasoned release and atomic order-cancellation cleanup.
Catalog availability and editing respect reservations; existing records and
activation remain unchanged. Migration 104 preserves 13 existing tables; 42 integration,
40 architecture/access checks and both hosted browser workflows passed. Production
was not changed. See [scope and verification](UNIT_RESERVATIONS_R7.md).

## R7.1 - Hosted staging verified (2026-10-23)

Sales Orders commit 6a8424e is deployed on ls-erp-staging. Migration 103 preserves
existing data/configuration. Hosted QA tenant tests passed for create/confirm/
cancel, immutable revisions, duplicate prevention, separate manager permissions,
module activation, tenant isolation and desktop/mobile screens. Runtime RLS and
mandatory audit records were checked directly with the restricted staging role.
Production remains at c0905b4 / dpl_BVmvJ2iay6VneUXS1vjYerXuA3RC.
See [R7.1 evidence and repeatable hosted checks](SALES_ORDERS_R7.md).

## R7.1 - Shared Sales Orders (2026-10-22)

Implemented locally: draft creation from saved quotation revisions, immutable
commercial snapshots, explicit confirmation/cancellation, required cancellation
reasons and transactional history/audit. Sales Orders is an optional module with
Sales Documents/CRM dependencies and separate read/create/confirm/cancel access.
Current opportunity record scope applies; no existing tenant is auto-activated.
No stock reservation, payment collection or automatic opportunity closure occurs.

The additive migration and workflow are verified in a disposable local database;
local browser checks cover desktop/mobile and access restrictions. Hosted staging
rollout is the next checkpoint. Production remains at the R6 release below.
See [Sales Orders behavior, tests and rollout](SALES_ORDERS_R7.md).

## R6 - Production release and recovery close-out (2026-10-22)

Branding, quotation PDF archiving, admin UI fixes and database adapter fixes were
merged to main at c0905b4 and released on 2026-10-21 (Asia/Calcutta). Production
erp.ewissen.in served the verified deployment; both migrations applied (102 total)
with existing records preserved. Nine live read-only checks passed and desktop/
mobile branding screenshots were inspected. Earlier staging-only entries below
are historical checkpoints, not the current production release status.

The storage recovery companion is now implemented locally. Twelve tests pass;
a fresh database restore matched 108 tables and financial totals, and both current
logo files recovered with matching checksums. Matching restored database references
were verified. Production had no archived PDFs at capture time. See
[recovery scope and evidence](STORAGE_RECOVERY.md). No hosted writes or deployment
were performed during this close-out. R7.1 Sales Orders remains planned: see
[scope and delivery sequence](SALES_ORDERS_R7.md).

## R6 - Quotation PDF archive: implementation (2026-10-20)

Draft previews remain temporary; Issue & Download archives one immutable PDF per
quotation revision in private Supabase storage. Downloads authorize the tenant and
record before returning a short-lived link. Concurrent issuance, revision history,
access controls and storage failures are covered by 101 passing local checks.
Build, TypeScript and targeted lint passed. See [archive workflow](QUOTATION_ARCHIVE.md).
Production release remains separate from the staging rollout.

## R6 - Tenant branding: staging verified (2026-10-19)

Tenant-specific logo optimization, preview and storage; sidebar and immutable
document branding. See [setup and verification](TENANT_BRANDING.md). Staging upload,
replacement/removal, saved quotation logo retention, desktop/mobile UI and tenant
isolation passed at b0fa998. Production remains unchanged.

## R6 - Products and Units: implementation verified (2026-10-18)

Optional Sales Catalog with a shared product/unit model, Real Estate unit details,
project Units tab and quotation item snapshots. Tenant activation, role permissions,
RLS and audited concurrent saves apply. See [R6 implementation](PRODUCTS_UNITS_R6.md).
Released on 2026-10-18 at commit 144598ff5e4cd3565f98e9387c720cfc4c2f8abf.
The additive migration is applied (100 migrations total). A fresh encrypted backup
was restored and compared before release. Existing data and financial totals
matched across migration. Live read-only checks passed; Sales Catalog remains
unallowed/disabled for all tenants pending intentional activation.

## Industry-neutral R5: released and live tenant reads verified (2026-10-18)

Production release 740cfc527a47aae55b397c5572fde080500e42b5 is live on the verified
leiwissen/ls-erp project. Both planned migrations applied (97 to 99). A fresh
encrypted backup was restored in isolation and checked before migration; existing
data, financial totals, identities, permissions and relationships reconciled.
Runtime access was restored to its original role attributes. Existing Vercel
environment settings were retained and the local project link was corrected.

The tenant administrator subsequently signed in to the dedicated test browser.
Live verification passed: dashboard connection; eight CRM desktop/mobile checks;
13 project/enquiry/conversion-form/settings/list checks; and five disabled-module
API denials. Screenshots were inspected. No client record/configuration writes were
performed by these UI checks. Earlier runtime checks covered seven existing user
contexts with 42 successful reads and six expected platform-scope denials.

R5 is closed. The user chose to proceed without further client write-flow testing.
The conversion form was opened without saving; quotation/payment-plan create,
version and PDF behavior retain isolated-test evidence. No client pipeline setup
or synthetic client record creation is pending as a release requirement.

Private receipts and screenshots remain under ignored tmp/industry-release and
backups/r5/643fd6867e3b; no customer records or credentials are included here.
The earlier preparation entries below are historical, not pending release steps.

## Industry-neutral R5: recovery permissions verified (2026-10-18)

Selective recovery now preserves managed schemas/default ACLs and restores all
application object owners/grants. Non-superuser migration and rollback rehearsed:
ownership/ACLs match source metadata; all data/schema/history fingerprints match,
zero FK orphans. Six source event-trigger functions exercised without modification.
See docs/INDUSTRY_NEUTRAL_CUTOVER.md for the reviewed exclusions and execution gates.
Next: agreed maintenance window, final target check and fresh verified backup,
then the two migrations and matching deployment. No production changes or push.

## Industry-neutral R5: freeze and rollback rehearsed (2026-10-18)

Seven isolated freeze/drain/reopen tests passed using the source operator privilege
shape. Reapplied both release migrations on the protected client copy, then restored
the backup over it: all source data/history/schema/RLS fingerprints match, zero
foreign-key orphans. Local ownership/ACL differences remain explicit: production
recovery-permission review is next, before the agreed maintenance window and fresh
backup. Concrete procedure: docs/INDUSTRY_NEUTRAL_CUTOVER.md. No hosted writes,
role changes, session termination, commit, push, relink or deployment.

## Industry-neutral R5: populated queries and grant compatibility passed (2026-10-18)

Forty-one sales/document/dashboard/custom-field tests passed, including an indexed
10,000-value filter and paginated 1,007-row quotation list without revision loads.
Read-only runtime-role inventory confirmed no RLS bypass or table ownership.
Source default grants reproduced before migration correctly grant both new tables;
nine terminology tests pass. ICU provider/locale and 15 ordering/case samples match,
while ICU versions differ. Existing Vercel settings retained; no secrets guessed.
Next: controlled write-freeze/cutover preparation, then an agreed maintenance window
and fresh backup. No production writes, commit, push, relink or deployment.
See docs/INDUSTRY_NEUTRAL_R5.md for evidence and remaining recovery limitations.

## Industry-neutral R5: historical fixtures and local recovery verified (2026-10-18)

All 99 migrations replayed with pre-upgrade synthetic data; 98 integration tests
passed with no skips, closing all four deferred historical checks. User chose
project-local backup storage: encrypted artifacts retained under ignored backups/,
restricted ACLs applied, copied checksums and in-memory decryption verified.
Recovery remains tied to this Windows account/PC. Six production settings are
missing locally; no values changed. Broader performance/environment equivalence,
configuration recovery and cutover remain. No live writes, commit, push or deploy.
See docs/INDUSTRY_NEUTRAL_R5.md for evidence and storage limitations.

## Industry-neutral R5: runtime and workflow checks passed (2026-10-18)

Baseline/current services match in 84 existing-account read comparisons on the
protected client restore, including response hashes and query counts/plans.
Ninety module/access assertions pass with full data fingerprints unchanged.
Fresh production build/TypeScript and all 58 local browser workflows pass; five
representative screenshots inspected. No application code change was needed.
Historical fixtures, broader performance/source-environment equivalence and
independent recovery/cutover work remain. No live writes, commit, push or deploy.
See docs/INDUSTRY_NEUTRAL_R5.md for evidence and limitations.

## Industry-neutral R5: deployment identity verified (2026-10-18)

Fresh user-authorized CLI login accesses leiwissen/ls-erp. Vercel confirms
erp.ewissen.in points to READY production deployment dpl_FjvreJBMLNBi4gNJtywYeNcngpzd
at baseline commit 5f13238. The stale local .vercel link remains unchanged;
release must explicitly select the verified project. Runtime, performance and
recovery gates remain. No live writes, push or deployment. See
docs/INDUSTRY_NEUTRAL_R5.md for the sanitized verification receipt.

## Industry-neutral R5: restored-client upgrade verified (2026-10-18)

Twelve checksum differences traced to original LF files with final CRLF: exact
bytes match the preserved October 4 copies and database history; normalized SQL
matches baseline Git. Pinned and validated that encoding without editing SQL or
history. All 97 baseline migrations reconcile. Prisma deployed both pending
migrations on a protected client restore (97 to 99); complete existing data,
financial and schema/security comparison passed. Repeat deployment was a no-op.
Thirty non-bypass database isolation assertions passed, with probes rolled back
and full post-test capture unchanged. Six checker tests, lint and source checks
passed. Temporary databases removed; backup/evidence retained. Vercel CLI auth
returns 403; renewed sign-in requested. Application/runtime, performance and full
recovery/deployment gates remain; no live writes, commit, push or deployment.
See docs/INDUSTRY_NEUTRAL_R5.md for evidence and remaining work.

## Industry-neutral R5: protected application restore verified (2026-10-18)

Confirmed Ewissen's Supabase target; encrypted public/app backup and two isolated
PostgreSQL 17 restores verified all 104 table fingerprints and financial totals,
with zero FK orphans. Exact CHECK-expression regroupings were reviewed; source
locale and grants remain runtime/recovery gates. All 97 baseline migrations
replayed, but 12 hosted historical checksums remain unexplained and still block
release. No history override or release migration applied. Snapshot format 2
supports non-null unique identities and stable C ordering; five tests, targeted
lint and source verification passed. Temporary databases removed; protected
backup retained, with Windows-account-bound key and retention review documented.
See docs/INDUSTRY_NEUTRAL_R5.md for limits and remaining gates. No client writes,
commit, push or deployment. Next: history reconciliation and recovery/deployment
identity before migration/runtime cutover checks.

## Industry-neutral R4 complete locally: release preparation (2026-10-18)

Release manifest pins 99 migrations (97 unchanged from 5f13238, two pending),
Prisma schema and allowed table/index changes. Local-only reconciliation streams
per-tenant identity/content fingerprints, checks FK/schema/RLS/history integrity
and stored financial totals. Pending terminology migration is transactional, with
failure rollback verified. Five checker/fixture tests passed, no skips; source
verification and targeted lint/whitespace passed. No runtime/UI change this batch.
Representative fixture evidence is not a client-data restore or complete upgrade
test. See docs/INDUSTRY_NEUTRAL_RELEASE.md and docs/INDUSTRY_NEUTRAL_R4.md.
No hosted query, client-data change, commit, push or deployment. Local fixture
databases removed and container stopped. Next: R5 target inventory, protected
client backup/restore rehearsal, full release gates and controlled cutover.

## Industry-neutral R4, batch 4 provider audit (2026-10-18)

Audited preset/report/dashboard/import/document boundaries. Import project choices
now skip project queries without projects.read; new/changed project links enforce
that permission on the server. Revoked import mappings reject rows without orphan
contacts. Existing linked context, conversion preservation and document snapshots
retain their established semantics. Preset definitions moved into owning modules;
application composition preserves IDs, versions and item keys.
80 unit/database checks and four distinct browser flows passed; dashboard recheck
passed after waiting for its completed summary. Build/TypeScript (135 pages,
exit 0), targeted lint and whitespace passed. Corrected dashboard and mobile import
screenshots inspected. No schema change, hosted query, client-data change, commit,
push or deployment; disposable DB stopped. See R4 notes for evidence.
Next: R4 migration manifest/reconciliation package. Client restore/cutover is R5.

## Industry-neutral R4, batch 3 configuration/export composition (2026-10-18)

Custom-field scope labels and team-context capabilities now come from registered
resources. Shared configuration contains no Real Estate scope branch. The generic
CSV button requires explicit owning-screen permissions, including report/record
intersection. Existing field identities, values, validation and exports remain.
40 unit/database checks and 11 browser flows passed; production compilation,
TypeScript and 135 pages completed. Targeted lint/whitespace passed, and desktop
field/mobile configuration screenshots were reviewed. See R4 notes for the
PowerShell informational-stderr wrapper status and detailed evidence.
No schema change, hosted query, client-data change, commit, push or deployment.
Disposable DB stopped. Next: remaining provider audit and migration/reconciliation
package; protected production restore/cutover evidence stays in R5.

## Industry-neutral R4, batch 2 sales view composition (2026-10-18)

Enquiry/opportunity filters and exports share the installed extension's query
mapping. Application creation pages delegate URL defaults to Real Estate; shared
editors receive neutral references. Existing links and stored associations remain
unchanged. Inactive extensions hide fields/captions and omit live filter/payload
data. Module refreshes retain authorized drafts; failed/revoked access still hides
the view. Stable extension loaders prevent unrelated panel changes reloading forms.
53 unit/database checks and 24 distinct browser flows passed across final runs;
two historical migration checks remain for R5. An initial tenant-switch failure
passed in isolation and in a full access-suite recheck, with no auth code changes.
Build/TypeScript (135 pages), lint and whitespace passed; filter screenshots reviewed.
No schema migration, hosted query, client-data change, commit, push or deployment.
Disposable local DB stopped. Next: configuration/export presentation boundaries,
remaining provider audit and the R4 migration/reconciliation package.
See docs/INDUSTRY_NEUTRAL_R4.md for evidence and remaining scope.

## Industry-neutral R4, batch 1 view isolation (2026-10-18)

Real Estate now owns project activity query construction and site-visit guidance;
shared WorkList accepts neutral composition inputs and retains its common controls.
Quotation editing uses neutral linked-record and business/registration wording.
No schema, saved field, API URL or snapshot format changed. Historical documents
retain their context when the addon is disabled; new context remains module-gated.
54 unit/database checks and six distinct browser flows passed; two older-schema
migration checks remain for R5. Build/TypeScript (135 pages), lint and whitespace
passed. Mobile/desktop screenshots inspected; corrected existing WorkList display
punctuation and reran the affected build/browser checks. Local database stopped.
No hosted query, client-data change, commit, push or deployment.
R4 remains open: next is enquiry/opportunity view state and route composition,
then configuration/export boundaries and the migration/reconciliation package.
See docs/INDUSTRY_NEUTRAL_R4.md for evidence and remaining scope.

## Industry-neutral R3(b), batch 9 validation presentation (2026-10-18)

Scoped R3 configuration work is complete locally: explicit record-name error
metadata, tenant-scoped response presentation, stable async fallbacks and current
work-history/follow-up captions. Canonical errors, permissions, stored content,
CSV identities and saved quotation labels are preserved. Successful requests add
no terminology query; annotated failures use one bounded snapshot after rollback.
161 unit/database checks and 24 distinct browser flows passed. Four historical
migration checks remain for R5. Build/TypeScript (135 pages), lint and whitespace
passed; mobile draft/conflict controls inspected. No hosted query, client-data
change, commit, push or deployment. Disposable local database stopped.
Next: R4 Real Estate view composition and migration package; R5 protected release.
See docs/INDUSTRY_NEUTRAL_R3.md for scope boundaries and verification evidence.

## Industry-neutral R3(b), batch 8 contextual copy and audit (2026-10-18)

Expanded configurable names in archive confirmations, access/help text, activity
controls and Real Estate guidance. Custom import scope captions change without
altering user field names, CSV codes or mappings. Shared provider; no new query.
43 checks passed: 34 unit/integration and nine distinct local browser flows.
Build/TypeScript (135 pages), lint and whitespace checks passed. Desktop/mobile
import screens and mobile archive confirmation inspected. Corrected an older
quotation test locator to respect batch 7's immutable saved summary headings.
No hosted query, client-data change, commit, push or deployment. Local DB stopped.
R3 remains open: next is explicit validation/error presentation plus remaining
loading/link/work-history copy. R4 composition and R5 protected release follow.
See docs/INDUSTRY_NEUTRAL_R3.md for coverage boundaries and evidence.

## Industry-neutral R3(b), batch 7 quotation document labels (2026-10-18)

New quotation defaults and revisions capture configured document labels. Saved
summaries/PDFs use immutable snapshot labels; existing snapshots retain original
wording. Real Estate owns context labels. No historical rewrite or new migration.
50 checks passed (43 unit/architecture/calculation/integration, seven browser flows),
production build/TypeScript, lint and desktop/mobile review passed. Three PDFs/six
pages rendered and inspected, including a 60-character wrapped section heading.
No hosted query, client-data change, commit, push or deployment.
Next: R3(b) completion/remaining-copy audit, then R4 view composition and R5 release.
See docs/INDUSTRY_NEUTRAL_R3.md for evidence and scope.

## Industry-neutral R3(b), batch 6 CSV terminology (2026-10-18)

Implemented locally: CSV template/mapping UI and enquiry/opportunity/report/project
export labels resolve tenant terminology. Renamed template headings retain stable
field keys across resets. Original correction headers/cells, mappings, duplicate
handling, validation, permissions and saved record values remain intact. Two scoped
presentation reads per template/upload/export; no per-row label queries.
53 checks passed (51 unit/architecture/integration, two browser flows); production
build/TypeScript, targeted lint and desktop/mobile screenshot review passed.
No migration, hosted query, client-data change, commit, push or deployment.
Next: R3(b) batch 7 generated document labels and remaining contextual copy;
R4 view composition and R5 protected migration/release remain pending.
See docs/INDUSTRY_NEUTRAL_R3.md for details and evidence.

## Industry-neutral R3(b), batch 5 report/dashboard terminology (2026-10-18)

Implemented locally: sales report controls, grouping/column metadata and dashboard
cards/charts/tables reuse shared terminology. Real Estate supplies its own display
keys; core CRM remains industry-neutral. Labels do not change SQL, counts, selected
filters/pages, stored names, quotation snapshots, routes or module/access checks.
No extra label query or migration. Configured labels refresh without data refetch.
52 checks passed: 43 unit/architecture/integration and nine local browser flows.
Build/TypeScript (135 pages), lint and whitespace checks passed. Desktop/mobile
report and dashboard screenshots inspected. Initial pagination test wait corrected.
No hosted query, client-data change, commit, push or deployment. Local DB stopped.
Next: CSV template/mapping/export and newly generated document terminology.
R3(b) remains in progress; R4-R5 pending. See INDUSTRY_NEUTRAL_R3.md for evidence.

## Industry-neutral R3(b), batch 4 configuration terminology (2026-10-18)

Implemented locally: configuration cards, activity types/plans/rules, custom-field
scopes, sales-team workflows, source/pipeline/reason copy and related account and
interaction controls reuse the shared terminology provider. Stable section keys,
field/workflow codes, selected IDs and reviewed plan requests preserve drafts and
stored data during label changes. No additional query or migration.
42 checks passed: 33 unit/architecture/integration and nine local browser flows.
Build/TypeScript (135 pages), targeted lint and whitespace checks passed. Desktop
configuration and mobile type-editor screenshots inspected. Two test selectors
were narrowed to detail values to avoid matching navigation/hidden options.
No hosted query, client data change, commit, push or deployment. Local DB stopped.
Next: reports/dashboard terminology, remaining contextual copy, imports/exports
and newly generated documents. R3(b) remains in progress; R4-R5 remain pending.
See INDUSTRY_NEUTRAL_R3.md for explicit coverage and evidence.

## Industry-neutral R3(b), batch 3 module terminology controls (2026-10-18)

Implemented locally using the existing shared provider: primary activity controls,
project/subproject details and property selectors, quotation and payment-plan
controls. Stable section keys preserve drafts during terminology changes. Stored
titles, IDs, payloads, histories, quotation snapshots and PDFs remain unchanged.
56 checks passed: 43 unit/architecture/integration and 13 distinct browser checks.
Build/TypeScript (135 pages), targeted lint and whitespace passed. Desktop/mobile
payment drawers reviewed with animations disabled. A test assertion was corrected
to reflect the existing disabled Edit button when Payment Plans is off.
No migration, hosted query, client data change, commit, push or deployment.
Next: remaining related/configuration controls and copy, reporting/import/export
and newly generated document terminology. R3(b) remains in progress; R4-R5 pending.
See INDUSTRY_NEUTRAL_R3.md for explicit coverage and verification evidence.

## Industry-neutral R3(b), batch 2 shared terminology consumers (2026-10-17)

Implemented locally: tenant/user-scoped label loading, contextual resolution and
initial CRM/navigation consumers. Shared contact/account/enquiry lists, main CRM
editors, opportunity list/board and project/subproject lists use configured record
names. Stable section keys preserve open forms and drafts during label refresh.
Routes, permission keys, stored values and saved document snapshots stay intact.
48 checks passed: 35 unit/architecture/integration and 13 distinct browser checks.
Build/TypeScript (135 pages), targeted lint and whitespace passed. Desktop/mobile
consumer screenshots reviewed. Initial test selector corrected before final passes.
No migration, hosted query, client data change, commit, push or deployment.
Next: remaining activity/project-detail/document consumers and messages, then
reports/import/export/new-document terminology. R3(b) is still in progress; R4-R5
remain pending. See INDUSTRY_NEUTRAL_R3.md for exact coverage and evidence.

## Industry-neutral R3(b), batch 1 terminology foundation (2026-10-17)

Implemented locally: module-owned allowlisted terminology catalogs (18 singular/
plural record labels), application composition, shared resolver, tenant/key storage,
revision control and Settings > Terminology. Only active tenant administrators
may edit. Module dependencies, normalized collisions and fixed control labels are
checked; reset restores defaults without losing history. Saves recheck access after
the shared tenant lock and commit strict audit/revision/label changes atomically.
44 checks passed: 41 unit/architecture/integration and three local browser workflows.
Production build/TypeScript (135 pages), targeted lint and whitespace passed.
Desktop/mobile settings screenshots reviewed. Migration 20261017120000 adds two
forced-RLS configuration tables; applied only to the disposable local database.
No existing data rewrite, hosted query, production migration, push or deployment.
R3(b) remains in progress: next apply labels consistently to consumer screens,
reports, imports/exports and new documents, retaining contextual defaults and
historical snapshots. R4-R5 remain pending. See INDUSTRY_NEUTRAL_R3.md.

## Industry-neutral R3(a) custom-field ownership (2026-10-17)

R3(a) is implemented and verified locally. Application composition registers the
existing field resources; modules own team/project context validation and explicit
batched export context queries. Platform checks module dependencies and rejects
mismatched resource/scope requests. Shared typed inputs now live in components/erp.
Existing IDs, types, scopes, required cohorts, stored values, permission rules,
import mappings and historical quotation snapshots remain intact. No schema change.
69 checks passed: 63 architecture/integration and six local browser sales workflows.
Production build/TypeScript (134 pages), targeted lint and whitespace passed.
No hosted query, client data change, migration, push or deployment. No new visual
acceptance claim. Next: R3(b), terminology catalog/store/resolver and administrator
configuration, followed by consumer coverage. R4-R5 release work remains pending.
See INDUSTRY_NEUTRAL_R3.md and INDUSTRY_NEUTRAL_REFACTOR.md.

## Industry-neutral R2 completion review (2026-10-17)

R2(a-d) is complete locally. CRM contracts, dashboard composition, shared UI,
Sales Documents contracts and operational service boundaries were reviewed against
R1 scope. The remaining coupon wait-time access gap now uses the shared booking
transaction with distinct coupon permissions. Core/import test fixtures use the
runtime tenant adapter. HTTP adapter boundaries have regression coverage.
445 distinct local checks passed: 69 unit, 191 operational/access/migration,
159 sales-domain integration and 26 browser workflows. Build/TypeScript (134 pages),
targeted lint and whitespace passed. Four older-schema migration fixtures remain
explicitly skipped/pending R5; they are not counted as passes. The tenant-default
schedule index fixture passed. The concurrent-plan case passed the full aligned
suite and three extra isolated runs after an initial failed/stalled fixture run.
Selected mobile import/dashboard and mobile/module-off report screenshots reviewed.
No hosted query, client data change, production migration, push or deployment.
Next: R3(a), resource-owned custom-field registration and contextual validation;
then terminology configuration and consumers. R4 view isolation and R5 protected
release rehearsal remain pending. Existing catalog audit delivery and client-form
version limits are documented rather than claimed as newly strengthened.
See INDUSTRY_NEUTRAL_R2.md and INDUSTRY_NEUTRAL_REFACTOR.md.

## Industry-neutral R2(d), batch 24 checkpoint (2026-10-17)

Single and bulk appointment changes now synchronize linked order-line staff/times
and saved duration atomically. The header uses the earliest retained service-line
start and tenant-local date. Siblings and financial snapshots stay unchanged.
Linked customer/service changes go through the order editor; started/completed
schedules and unconfirmed-parent activation are protected. Ambiguous/foreign
links fail closed. Individual cancellation/completion does not infer order status,
coupon usage or stock changes. Those remain explicit order actions. Parent revision
and linked before/after audits commit with appointment changes, or all roll back.
All appointment/order writers now share fresh under-lock access checks; standalone
creation also uses a strict atomic audit. Batch reads are tenant/line scoped.
214 distinct local checks passed, including 8 browser workflows, plus production
build/TypeScript (134 pages), targeted lint and whitespace. No visual review claimed.
No schema migration, hosted query, client data change, push or deployment. Next:
R2(d) completion review before R3 common configuration. R3-R5 remain pending.
See INDUSTRY_NEUTRAL_R2.md.

## Industry-neutral R2(d), batch 23 checkpoint (2026-10-17)

Existing Flexible weekly/active recurring plan changes now capture missing past
history before mutation, including the full old range of displaced patterns.
Saved snapshots remain unchanged; tenant/mode scoping, tenant-yesterday cutoffs,
merged ranges and 366-date source batches bound capture. Draft/dormant plans do
not snapshot unrelated history. New backdated records may populate missing history.
Explicit corrections stay in existing daily-date/leave workflows with precedence,
booking guards and strict atomic audits. Capture or audit failure rolls back all writes.
Past roster display uses saved bounds and paid minutes rather than current template
hours/breaks; exact historical break layouts are not available in existing snapshots.
206 distinct local checks passed, including 8 browser workflows, plus production
build/TypeScript (134 pages), targeted lint and whitespace. No visual review claimed.
No migration, hosted query, client data change, push or deployment. Next: reverse
appointment/order synchronization. R2(d) in progress; R3-R5 pending.
See INDUSTRY_NEUTRAL_R2.md.

## Industry-neutral R2(d), batch 22 checkpoint (2026-10-17)

Daily override and Flexible slot saves/deletions now share effective-availability
booking safeguards. Conflicts roll back the whole change; compatible fallback and
higher-priority weekly/recurring/override/leave coverage remain valid. Daily checks
use affected staff, padded UTC query bounds and exact tenant dates. Candidate reads
are paged and sources batched. The existing conflict-resolution response is retained:
only after rollback, current Appointments access determines whether details may be
loaded. Restricted users receive counts without booking/customer details.
Fresh module/role/permissions and slot mode are checked after waiting. Roster writes,
corrected history and strict before/after audits commit together. Empty deletions and
fully skipped ranges emit no audit; historical daily corrections still affect only
selected dates. 201 distinct local checks passed, including 8 browser workflows,
plus production build/TypeScript (134 pages), targeted lint and whitespace.
No migration, hosted query, client data change, push or deployment. Next: explicit
historical plan-correction policy and reverse appointment/order synchronization.
R2(d) remains in progress; R3-R5 pending. See INDUSTRY_NEUTRAL_R2.md.

## Industry-neutral R2(d), batch 21 checkpoint (2026-10-17)

Standard schedule changes, assignment endings and shared template edits now protect
valid active/future bookings under the common scheduling lock. Default changes
cover unassigned Standard staff; shared templates also protect Flexible overrides.
Compatible fallback is allowed; existing invalid bookings do not block repairs.
Shared plan helpers retain paged/scoped booking reads and batched source resolution.
Fresh role/module/permissions are checked after waiting. Main writes, child records
and strict audits (including displaced defaults) commit or roll back together.
History captures preserve saved snapshots; templates referenced by history cannot
be deleted. Repeated assignment endings are no-ops. 194 distinct local checks,
production build/TypeScript (134 pages), targeted lint/whitespace passed, including
8 local browser workflows. No migration, hosted query, client data change, push or
deployment. Next: daily override/slot mutation safeguards, explicit historical
corrections and reverse appointment/order policy. R2(d) remains in progress;
R3-R5 pending. See INDUSTRY_NEUTRAL_R2.md.

## Industry-neutral R2(d), batch 20 checkpoint (2026-10-17)

Flexible weekly/recurring plan changes now reject newly invalid active/future
bookings under the shared scheduling lock, including overdue in-progress work,
far-future bookings and dates outside displaced patterns' replacement ranges.
Candidate reads are paged, source reads batched, and errors omit customer details.
Compatible changes retain existing precedence and do not rewrite saved history.
Writer role/module/permissions are rechecked after waiting. Plan changes, strict
before/after audits and displacement audits commit together; failed audits roll
back everything. Duplicate wrapper audits removed; repeat deletion/deactivation
is a no-op. 188 distinct local checks and production build/TypeScript (134 pages)
passed, including 8 browser workflows; targeted lint/whitespace passed. Local test
database stopped. No migration, hosted query, client data change, push or deployment.
Next: Standard schedules/templates/assignments, explicit historical plan corrections
and reverse appointment/order policy. R2(d) remains in progress; R3-R5 pending.
See INDUSTRY_NEUTRAL_R2.md.

## Industry-neutral R2(d), batch 19 checkpoint (2026-10-17)

Standard live availability, roster history and roster display share schedule-start
rotation and week-off rules. Assignment dates bound applicability without restarting
the cycle; default schedules fill unassigned dates, never assigned off days. Scoped
range loads and cached schedule maps avoid per-date queries/repeated calculations.
Standard/Flexible/override break segments are shared; existing history snapshots
remain unchanged during normal capture. No retrospective repair or migration.
181 distinct local checks passed, including 8 browser workflows. Production build/
TypeScript passed (134 pages); targeted lint/whitespace passed. Local test database
stopped. No hosted query, client data change, push or deployment. Next: plan-change
booking effects/transactional audits and reverse appointment/order policy. R2(d)
remains in progress; R3-R5 pending. See INDUSTRY_NEUTRAL_R2.md.

## Industry-neutral R2(d), batch 18 checkpoint (2026-10-17)

Flexible roster history and live availability now use one range loader/resolver
for weekly plans, recurring cycles and daily slots, including breaks, explicit off
days and sparse-day fallback. Leave and daily overrides retain higher precedence.
History loads selected Flexible staff in batches; resolving further dates adds no
queries. Normal missing-history capture preserves existing snapshots; explicit
corrections remain limited to their affected dates. No retrospective repair.
176 distinct local checks passed, including 8 browser workflows. Production build/
TypeScript passed (134 pages); targeted lint/whitespace passed. Local test database
stopped. No migration, hosted query, client data change, push or deployment.
Next: Standard schedule history parity, plan-change effects/transactional auditing
and reverse appointment/order policy. R2(d) remains in progress; R3-R5 pending.
See INDUSTRY_NEUTRAL_R2.md.

## Industry-neutral R2(d), batch 17 checkpoint (2026-10-17)

Staff scheduling-mode changes now use a Workforce service and the shared scheduling
transaction before user-security row locks. Checks reread current role/module access,
use tenant calendar cutoffs, and block changes until active/future bookings are
resolved explicitly (including overdue in-progress appointments). No plan deletion
or history rewrite. Mode, profile/user changes and strict audit commit together;
responses return saved details and unexpected errors use a safe server message.
180 distinct local checks passed, including 8 local browser workflows. Production
build/TypeScript passed (134 pages); targeted lint and whitespace passed. Local test
database stopped. No migration, hosted query, client data change, push or deployment.
Next: unify weekly/recurring plan history precedence with live availability, then
plan-change effects/auditing and reverse appointment/order policy. R2(d) remains
in progress; R3-R5 are pending. See INDUSTRY_NEUTRAL_R2.md.

## Industry-neutral R2(d), batch 16 checkpoint (2026-10-17)

Resolved the nested-plan RLS failure: interactive timeouts could leave a late query
running after rollback. The adapter now blocks queries when completion begins;
timeout/reuse tests verify rollback and tenant isolation. Flexible plan saves and
clones use parent-first bulk inserts per level without changing RLS policies.
Leave review/cancel/revoke and bulk review share the scheduling lock, recheck record
scope and booking conflicts, use tenant midnight, and commit status/history/audit
atomically. Notifications follow commit; unexpected failures use safe server errors.
192 distinct local checks passed, including 8 browser workflows. Production build/
TypeScript passed (134 pages); targeted lint/whitespace passed. Recurring-plan and
leave-conflict screenshots inspected. No migration, hosted query, client data change,
push or deployment. Local test database stopped afterward. Next: staff-mode writer
coordination, plan-change history/booking effects and reverse order policy. R2(d)
is still in progress; R3-R5 remain pending. See INDUSTRY_NEUTRAL_R2.md.

## Industry-neutral R2(d), batch 15 checkpoint (2026-10-17)

Booking pricing previews now use the saving service for coupon eligibility, usage,
taxes and line totals. The editor debounces/cancels requests and requires a current
successful preview before saving; notes retain saved financial snapshots. Summary,
editor and invoice share net-subtotal display semantics without altering saved
amounts; invoice rates preserve quoted prices and mark inclusive tax.
178 distinct local checks passed, including 8 browser workflows; production build/
TypeScript passed (134 pages). Lint/whitespace passed with the existing tenant-screen
warning. Invoice and browser totals screenshots inspected. No migration, push,
deployment or client data change. Initial combined-run Workforce nested-plan RLS
failures did not reproduce on rerun; investigation remains required, not resolved.
Next: Workforce coordination/RLS investigation and reverse order policy. R2(d)
is still in progress; R3-R5 remain pending. See INDUSTRY_NEUTRAL_R2.md.

## Industry-neutral R2(d), batch 14 checkpoint (2026-10-17)

Booking taxes now resolve catalog defaults after loading catalog references, retain
explicit empty selections/zero prices, reject unavailable IDs and preserve inclusive
pennies. Scheduling/metadata retains saved tax snapshots; financial edits use current
active definitions. Real dates, clock values, percentages, array and monetary limits
are validated. Shared tenant-time validation handles partial edits, UTC-midnight
boundaries and DST gaps/repeated hours without overwriting unrelated fields.
172 distinct local checks passed, including 7 browser workflows; production build/
TypeScript passed (133 pages). Lint/whitespace passed with the existing tenant-screen
warning. Local database stopped. No migration, push, deployment or client data change.
Next: unify editor/server pricing and coupon eligibility/subtotal display semantics;
then remaining Workforce coordination. R3-R5 remain pending. See INDUSTRY_NEUTRAL_R2.md.

## Industry-neutral R2(d), batch 13 checkpoint (2026-10-17)

Coupon and invoice routes now delegate to shared Appointments module services.
Coupon edits preserve omitted settings and validate merged dates/discounts. Coupon
mutations share the booking lock and commit audits atomically; used codes cannot
be renamed and referenced coupons are deactivated. Global/per-customer usage limits
use bounded database aggregates over non-canceled orders, excluding an edited order.
Invoices share saved prices and tenant time and now include product lines. Email
keeps separate edit/export gates and post-delivery audit semantics; tests stub SMTP.
166 distinct local checks passed, including 7 browser workflows; production build/
TypeScript passed (133 pages). Lint/whitespace passed with one existing tenant-screen
warning. Generated invoice PDF was visually inspected. Local database stopped.
No push, deployment, new migration or client data change. Next: default taxes,
financial recalculation and full booking date/time validation; then remaining
Workforce coordination. R3-R5 remain pending. See INDUSTRY_NEUTRAL_R2.md.

## Industry-neutral R2(d), batch 12 checkpoint (2026-10-17)

Order detail/edit now use shared module services and the tenant scheduling lock.
Edits preserve line and appointment IDs, terminal history and saved prices/durations
for metadata/status changes. Stock transitions and strict edit audits commit with
the order. Repeated status commands are idempotent; stale preflight and foreign/
duplicate line IDs are rejected. Referenced lines cannot be deleted.
Booking editor/summary now use tenant wall time; a browser save verified unchanged
Asia/Kolkata scheduling from Los Angeles. 158 distinct local checks passed,
including 7 browser workflows; production build/TypeScript passed (133 pages).
Lint/whitespace passed with one pre-existing tenant-screen hook warning.
No push, deployment, new migration or client data changes. Next: coupon/invoice
extraction and financial/date-time validation. Reverse synchronization from
individual appointments to orders and remaining Workforce coordination still need
an explicit policy and implementation; see INDUSTRY_NEUTRAL_R2.md.

## Industry-neutral R2(d), batch 11 checkpoint (2026-10-16)

Booking order listing and creation now use shared module services. Confirmed
creation rechecks availability, catalog data and coupon usage inside the tenant
scheduling transaction; order, linked appointments, stock and audit commit together.
Shared inventory deductions now guard against concurrent overselling. Draft creation
avoids unnecessary preflight reads. Existing response contracts and gates remain.
149 distinct local checks passed, including 6 browser workflows. Production build
and TypeScript passed (133 pages); lint has no errors and one existing warning.
No push, deployment, new migration or client data changes. Next: order detail/edit
and linked appointment history/status coordination, then coupon/invoice extraction.
Order PATCH and remaining nonparticipating writers are not covered by the create
lock guarantees; see INDUSTRY_NEUTRAL_R2.md for the remaining limits.

## Industry-neutral R2(d), batch 10 checkpoint (2026-10-16)

Appointment detail/edit/cancel and bulk resolution now use shared module services.
Mutations reuse the scheduling lock and commit their audit events in the same
transaction. Fixed status-only reactivation, missing bulk working-hour/customer
checks and within-batch conflicts. Saved durations and bulk offsets are preserved;
missing selections fail as a whole and repeated cancellations are idempotent.
125 distinct local checks passed, including 6 browser workflows; production build
and TypeScript passed. Changed-file lint: no errors, one existing warning.
No push, deployment, new migration or client data changes. Next: order/coupon/
invoice workflows and linked appointment coordination; remaining Workforce
history and nonparticipating writers are still tracked in INDUSTRY_NEUTRAL_R2.md.

## Industry-neutral R2(d), batch 9 checkpoint (2026-10-16)

Appointment list/create and availability routes now use shared module services.
List dates use tenant-local boundaries; paging has stable ordering. Shared
projections/serialization serve list/create/detail. Availability validates
excluded appointment ownership. Standalone creation uses the shared schedule
transaction and reads availability on that same connection, preventing overlapping
concurrent standalone creates and rechecking hours after schedule changes.
118 distinct local checks passed, including 6 browser workflows; production build
and TypeScript passed. Changed-file lint: no errors, one existing warning.
Nothing pushed, deployed or applied to production. Next: appointment edit/bulk,
order/coupon/invoice extraction and remaining booking/workforce coordination.
Other booking writers and weekly/recurring history alignment remain pending.
See INDUSTRY_NEUTRAL_R2.md for evidence and limits.

## Industry-neutral R2(d), batch 8 checkpoint (2026-10-16)

Weekly plans and recurring pattern list/detail/save/clone/deactivate/preview
routes now use shared Workforce services. Common nested records replace repeated
writers; the transitional workforceSession adapter is removed. Weekly/recurring
writes share the scheduling lock. Fixed clone-source overlap, actual-state
activation permission checks and clone destination audit IDs. Preview uses real
business dates, save validation and an inclusive 90-day horizon. Existing weekly
and recurring availability precedence is verified.
96 distinct local checks passed, including 6 browser workflows; production build
and TypeScript passed. Changed-file lint has no errors and one existing warning.
Nothing pushed, deployed or applied to production. Next: remaining appointment
extraction and booking/workforce coordination, including weekly/recurring history.
See INDUSTRY_NEUTRAL_R2.md for detailed evidence and remaining limitations.

## Industry-neutral R2(d), batch 7 checkpoint (2026-10-16)

Daily roster overrides, flexible slots and history now use shared Workforce
services. Fixed unmatched staff filters, foreign-template validation and business
calendar-date conflict checks. Daily mutations/history commit together using the
shared schedule lock; skipped dates and existing read-time snapshots are retained.
History helpers moved into Workforce with mandatory tenant scope and UTC DATE
arithmetic. Weekly/recurring plans and broader booking coordination remain next.
89 local checks passed, including 5 browser workflows; production build and
TypeScript passed. Changed-file lint: no errors, one existing tenant-screen warning.
No push, deployment or production data/schema changes. Batch-6 default-schedule
index migration remains pending for R5. See INDUSTRY_NEUTRAL_R2.md for evidence,
remaining concurrency/fallback limits and historical-date reconciliation notes.

## 2026-10-16: Industry-neutral R2(d), sixth operational batch (local)

Leave options/approved queries and standard schedule/assignment services now live
in Workforce; six more routes are HTTP adapters. Shared validation/projections
preserve access and response contracts. Unmatched staff filters no longer expand
to all assignments; mixed foreign selections fail without partial saves. Standard
schedule writes serialize per tenant, retain overlap checks and atomically save
history/default/block/assignment changes. Default-change permission checks and
displaced-ID audit records are based on the locked state.
Prepared and locally applied migration `20261016170000_tenant_default_shift_schedule`:
replace the old global default index with tenant-specific uniqueness, with no row
rewrites. Production application remains deferred to R5, including protected-copy
reconciliation and restore rehearsal. No production changes, push or deployment.
Verification: 45 CRM/unit/architecture, 4 Workforce unit, 24 Workforce RLS integration,
2 migration and 5 local browser checks passed (80 total; no skips). Build/TypeScript,
whitespace and local migration status passed; lint has no errors and one existing
tenant-screen hook warning. Leave-reschedule screenshot inspected; local DB stopped.
Next R2(d): roster/override/flexible-plan services and roster date handling, then
remaining booking coordination. See [R2 delivery notes](INDUSTRY_NEUTRAL_R2.md).

## 2026-10-16: Industry-neutral R2(d), fifth operational batch (local)

Leave request list/detail/submission and review/cancel/revoke/bulk orchestration
now belongs to `modules/workforce/leave-request-service.ts`. Six routes retain
HTTP validation/response contracts and existing module/action authorization.
Direct-report, personal access and conflict-detail privacy checks are preserved.
Conditional status writes reject competing stale actions; bulk counts, audits and
notifications use only IDs actually changed. Past roster refreshes commit with
the status change and roll back together on failure. Existing post-commit audit
and notification delivery behavior is retained. No schema or production changes.
Verification: 45 CRM/unit/architecture, 4 Workforce unit, 19 Workforce RLS
integration and 5 local browser tests passed, no skips. Build/TypeScript passed;
changed-file lint has no errors and one pre-existing tenant-screen hook warning.
Leave-reschedule screenshot inspected. See [R2 delivery notes](INDUSTRY_NEUTRAL_R2.md)
for limits, including remaining booking coordination and roster timezone review.
Next R2(d): leave options/approved lists and remaining shift scheduling/roster
services. R3-R5 remain pending. Nothing pushed/deployed; local test DB stopped.

## 2026-10-16: Industry-neutral R2(d), fourth operational batch (local)

Leave definition/group services, request rule/timeline helpers and notifications
now live in Workforce; their four former API helper files were removed. Definitions,
groups and shift templates use thin routes with existing module/action/audit gates.
Shared leave helpers require tenant scope, including relationship and notification
queries. Shift table paging is validated and existing selector/sort behavior remains.
Fixed an existing partial-edit default bug that could reset leave configuration or
change selective group assignment to all staff. Omitted fields now stay unchanged;
explicit clears/false/zero remain supported. No stored data repair or schema change.
Local verification: 45 CRM/unit/architecture, 4 Workforce unit, 13 Workforce RLS
integration and 5 browser tests passed; no skips. Build/TypeScript/whitespace passed;
lint has no errors and the same existing tenant-screen hook warning. Integration
and build/browser checks were repeated after preserving template-table sort fallback.
Leave-reschedule screenshot inspected. See [R2 delivery notes](INDUSTRY_NEUTRAL_R2.md).
Next R2(d) work: leave-request workflow orchestration and remaining shift schedule/
assignment/roster/flexible-plan routes. R3-R5 remain pending. Nothing pushed or
deployed; production is untouched. The disposable database was stopped after checks.

## 2026-10-16: Industry-neutral R2(d), third operational batch (local)

Inventory categories/suppliers and Services catalog/categories now own reusable
list/create/edit/archive services. Typed projections are shared per resource;
service creation/editing reuse tenant-scoped category/package/tax validation.
Eight routes retain HTTP contracts and existing activation/permission/audit gates.
Referenced records keep their existing inactive/archive behavior. No schema or
stored data changes, forwarding layers or generic CRUD framework were introduced.
Local verification: 45 unit/architecture, 28 integration and 5 browser tests passed;
no skips. Build/TypeScript/whitespace passed. Lint has no errors and the same existing
tenant-screen hook warning. Leave-reschedule screenshot inspected.
See [R2 delivery notes](INDUSTRY_NEUTRAL_R2.md). Workforce Leaves/Shifts rules are
next in R2(d); R3-R5 remain pending. Nothing pushed or deployed; production is
untouched. The disposable local database was stopped after verification.

## 2026-10-16: Industry-neutral R2(d), second operational batch (local)

Product and purchase rules moved to Inventory services with shared projections,
serializers and relationship validation. Purchase receipt updates lock the scoped
purchase row and retain cumulative quantities; repeated/concurrent receipts no
longer add stock twice. Movement inserts are batched. Purchase responses now show
current received quantities and notes. No stored data or schema is rewritten.
Operational dashboard queries belong to their modules, with activation/read gates;
application composition and date policy are in application/dashboard. The dashboard
route reuses core authorization rather than reloading the access user.
Local verification: 45 unit/architecture, 49 integration and 6 browser tests passed;
no skips. Final Inventory retest passed (15 tests). Build/TypeScript/whitespace
passed; lint has no errors and the same existing tenant-screen hook warning.
Desktop and mobile dashboard screenshots inspected. See
[R2 delivery notes](INDUSTRY_NEUTRAL_R2.md) for receipt checks and remaining R2(d)
category/supplier, service and workforce route work. R3-R5 remain pending.
Nothing pushed or deployed; production data/configuration is untouched.

## 2026-10-16: Industry-neutral R2(d), first operational batch (local)

Appointments owns its order pricing/resolution/scheduling helpers; Workforce owns
staff availability; Inventory owns transaction-bound stock changes. Services
catalog-use access is exposed from its policy. Former helper paths are removed,
without forwarding files. Availability requires explicit tenant scope. Tenant and
organization descriptions now say business tenant. No stored names/schema changes.
Local checks: 43 unit/architecture, 40 database integration and 5 browser tests
passed; build/TypeScript and whitespace passed. Lint has no errors and one existing
tenant-screen hook warning. Leave/reschedule screenshots inspected. See
[R2 delivery notes](INDUSTRY_NEUTRAL_R2.md). Purchase/catalog, operational dashboard
and remaining route services are still R2(d) work. R3-R5 remain pending.
No production operations, migrations, push or deployment.

## 2026-10-16: Industry-neutral refactor R2(c), local checkpoint

Sales Documents now receives a narrow transaction/audit/opportunity-scope/context
contract; Real Estate document context is separate from the CRM extension API.
Nine CRM UI wrapper files were removed. Neutral ERP components are imported directly;
permission-aware record controls live in platform/access and retain existing gates.
No schema or saved-document changes. See [R2 delivery notes](INDUSTRY_NEUTRAL_R2.md).
Local verification: 41 CRM/unit, 6 calculation, 17 database integration and 23 browser
tests passed, no skips; focused mobile import selector rerun passed. Build, TypeScript,
changed-file lint and screenshot review passed. R2(d) and R3-R5 remain pending.
Nothing pushed or deployed; Ewissen data and production are untouched.

## 2026-10-16: Industry-neutral refactor R2(b), local checkpoint

Dashboard queries/types/widgets now belong to CRM, Real Estate and Sales Documents;
`application/dashboard` composes them and shared presentation stays module-neutral.
Application route metadata is injected into platform access controls. Generic
constraint/retry helpers moved to platform, removing reverse CRM dependencies.
KPI definitions, response shape, access rules and persistence remain unchanged.
See [R2 delivery notes](INDUSTRY_NEUTRAL_R2.md). Local verification: 40 unit,
13 database integration and 11 browser tests passed, with no skips. Build,
TypeScript, targeted lint and desktop/mobile screenshot review passed.
R2(c-d) and R3-R5 remain pending. No push, deployment or hosted data changes.

## 2026-10-16: Industry-neutral refactor R2(a), local checkpoint

CRM query, report, export and import boundaries now obtain industry-specific
behaviour from extension contracts. Real Estate owns its project validation,
report columns/grouping and dependent import choices. No schema or client-data
migration is needed for this batch. See [R2 delivery notes](INDUSTRY_NEUTRAL_R2.md).
Local checks: 36 unit, 13 import integration, 104 broader integration and 7 browser
tests passed; 4 historical migration-fixture cases were skipped. Production build,
TypeScript and targeted lint passed; desktop/mobile screenshots were inspected.
R2(b-d) and R3-R5 remain pending. Nothing pushed or deployed; no hosted data touched.

## 2026-10-16: Industry-neutral refactor R1 audit

R1 repository audit and migration design are complete. See the active
[R1-R5 refactor plan](INDUSTRY_NEUTRAL_REFACTOR.md) for the file-level
scope, data-preservation invariants, verification gates and cutover plan.
R2-R5 are not implemented. Local CRM baseline: 33 tests passed. No
production access, application changes, migrations, push or deployment
were performed. Production stays on the current release until R5.

## 2026-10-06: Enquiry spreadsheet import

CSV/XLSX upload, column mapping, read-only row validation, resumable import and
correction download are implemented. Duplicate email/phone rows are skipped with
no updates or contact reuse. Shared enquiry, property and custom-field rules apply.
See [enquiry import](CRM_ENQUIRY_IMPORT.md) for limits, access and verification.
Migration: `20261006100000_enquiry_import`.

## 2026-09-29: Project detail interface (release)

Projects and subprojects now share a read-only overview, record-local tabs and
focused section edit panels. Optional creation fields are collapsed and currency
defaults to business settings. Shared empty pagination is hidden. No schema or
API changes; no hosted data writes. Push/deployment via main is authorized. See [UI delivery notes](CRM_PROJECT_DETAIL_UI.md).

## 2026-09-29: Modular navigation and optional Sales Documents (release)

Sidebar-only CRM, Contacts, Activities, Sales Documents and Real Estate groups
are implemented. Sales Documents and its Payment Plans capability have separate
tenant switches, dependency checks and server enforcement. Quotation code is
extracted from CRM; existing URLs and saved versions are retained. See
[delivery notes](CRM_MODULE_NAVIGATION_DELIVERY.md). The additive flag-backfill
migration is applied (87 migrations up to date); application release is authorized
via main. Hosted workflow verification remains pending.

## 2026-09-29: Quotation / payment-plan documents (release)

Reusable quotation templates, exact charges/instalments, immutable versions and
PDF download are implemented. See [delivery notes](CRM_QUOTATIONS_PAYMENT_PLANS.md).
The [four-phase checkpoint](CRM_CHECKPOINT_2026_09_29.md) is already pushed, migrated
and deployed. The quotation migration is also applied; all 86 hosted migrations are up to date.
Application release is authorized via main.
Full hosted workflow verification remains deferred by user instruction.

## 2026-09-29: CRM checkpoint release

The three Odoo-alignment migrations (project choices, custom fields and sales
teams) have applied successfully to the hosted database. Application deployment
`df1b560` is Ready on Vercel, including CRM Test. Per user instruction, full hosted
workflow verification is deferred
until after quotation/payment-plan implementation. Prior local checks remain
recorded in the phase documents; they are not hosted acceptance results.

## 2026-09-29: Odoo alignment Phase 4 (local, not deployed)

Sales teams, member assignment, qualification/direct-opportunity workflows,
team-scoped custom fields and reviewed configuration presets are implemented.
Existing staff visibility and unassigned-record workflows are preserved. Team
filters reconcile sales reports and exports. See [Phase 4 delivery and checks](CRM_ODOO_PHASE_4.md).
No hosted data or migrations changed. Payment-plan documents are the next agreed
feature; collections and accounting remain deferred.

## 2026-09-29: Odoo alignment Phase 3 (local, not deployed)

Shared typed custom fields now cover enquiries, opportunities and Real Estate
projects. Manager configuration, prospective required rules, permissions,
conversion snapshots, indexed filters and batch CSV exports reuse one engine.
See [Phase 3 delivery and verification](CRM_ODOO_PHASE_3.md). Phase 4 sales teams
and workflow presets remain planned. No hosted records or migrations changed.

## CRM Odoo alignment Phase 2 - 2026-09-29

Implemented locally: configurable project statuses, shared property categories
and buying timeframes under CRM Configuration > Real Estate. Includes tenant
catalogs, defaults, ordering, archive/restore, searchable selectors and preserved
labels. The additive migration was verified against existing local fixture data;
CRM regressions and desktop/mobile browser checks passed. See
[CRM_ODOO_PHASE_2.md](CRM_ODOO_PHASE_2.md) for verification and release/recovery.
No hosted migration or deployment was performed. Custom fields are the next phase.

## CRM Odoo alignment Phase 1 - 2026-09-29

Implemented locally: injected CRM extension contracts, application composition,
Real Estate server/view adapters and CRM Configuration navigation. Core CRM no
longer imports Real Estate implementations. Existing APIs and data remain compatible;
no migration is required. See [CRM_ODOO_PHASE_1.md](CRM_ODOO_PHASE_1.md) for checks
and local-versus-hosted status. Configurable project choices are the next phase.

## Odoo benchmark and early refactor decision - 2026-09-29

The active forward plan is [CRM_ODOO_ALIGNMENT_PLAN.md](CRM_ODOO_ALIGNMENT_PLAN.md).
It preserves shared CRM and optional Real Estate, prioritizes industry integration
boundaries, configurable project choices and reusable additional fields, then
sales-team workflow configuration. These refactors are planned, not implemented.
Existing CRM Test leads remain the regression baseline; no pilot or import is requested.
Older deployment notes below are historical; the latest recorded release baseline
is commit `3e2971c`, including configurable activity types.

## Configurable CRM activity types - 2026-09-28

Tenant-specific activity types, inherited behaviours, defaults, filters and history
are implemented. See [CRM_ACTIVITY_TYPES.md](CRM_ACTIVITY_TYPES.md) for setup and verification.

## Configurable lost reasons - 2026-09-28

Shared enquiry/opportunity reasons, conditional closing controls, scoped filters,
reporting and historical-label preservation are implemented. See
[CRM_LOST_REASONS.md](CRM_LOST_REASONS.md) for configuration and verification.

## CRM Phase 6 internal regression - 2026-09-28

Phase 6 now uses the existing CRM Test leads, as requested by the user.
Read-only admin/staff checks and an upgrade baseline are in
[CRM_SALES_PHASE_6.md](CRM_SALES_PHASE_6.md). The hosted business still lacks
Phase 2-5 endpoints; deployment and new sales workflow checks remain pending.
No client pilot or legacy import is part of this step.

## CRM sales extension milestone - 2026-09-28

Phases 2-5 are implemented and verified locally, pending deployment.
See [Phase 2](CRM_SALES_PHASE_2.md) for lead intake and
[Phase 3](CRM_SALES_PHASE_3.md) for optional Real Estate projects, module
dependencies, staff access, migration and verification.
[Phase 4](CRM_SALES_PHASE_4.md) adds optional project-linked enquiries/opportunities,
buyer requirements, preserved conversion context, project sales views and an
explicit editable pipeline draft. [Phase 5](CRM_SALES_PHASE_5.md) adds scoped sales
reporting, reconciling drill-downs and bounded CSV exports. The active delivery
sequence is [CRM_EXTENSIBILITY_PLAN.md](CRM_EXTENSIBILITY_PLAN.md).

# Modular business platform — CRM milestones 1–7

## Contact workspace UI — 2026-09-28

The contact detail view uses separate cards for contact information, business
accounts, activities and shared interaction history. Fixed choices use the shared
shadcn/Radix `DropdownSelect`; large record choices retain server-side searchable
comboboxes. Contact activities expose search and status, group secondary filters
in a labelled popover, and place Apply plan / Log interaction in More actions.
Mobile activities use cards; empty sections omit redundant tables and pagination.

`CrmSection` provides the section pattern for further CRM work. The compact work
list, interaction card and pagination treatments are opt-in on this view; other
CRM screens retain their current layout. Contact saves, archive/unlink confirmation,
server pagination, record context, permissions and version checks are preserved.
No API or database changes are required. Seven browser checks exercise the real
components with intercepted test data and writes, including filters, pagination,
archive/restore, account relationships, staff read-only access and mobile themes.

Customer interactions and activity history/internal notes now share a connected
timeline with event icons, author initials, timestamps and separate message cards.
Both timelines use centered, independently paginated controls. Internal notes
retain their permission checks and history retains business-time-zone formatting.
Local browser verification covers light/dark themes, mobile layout, centered
pagination, note submission and read-only access; history-format regressions pass.

## Architecture decision

Keep one Next.js application and PostgreSQL database. The business tenant is the
isolation boundary. Organization remains the parent/provisioning grouping; it does
not grant implicit access to tenant CRM records. A property development is a
business record, not a tenant. Property renters are unrelated to SaaS tenants.

`platform/` owns business request context, module metadata and shared errors.
`modules/crm/` owns contacts, business accounts, their relationships, enquiries,
tasks, activity, validation and operations.
`app/` contains thin API entry points and pages. Existing UI primitives are reused.
CRM operations recheck the current active user and enabled module, enforce record
scope and run changes and required audit entries in one transaction. Serializable
transaction conflicts are retried up to twice; record edits also carry a version.
Other modules and future integration adapters must call these operations.

The first independently switchable module is CRM. Legacy salon, inventory,
purchasing and workforce routes are deliberately not advertised as switchable:
their server boundaries must first be extracted and tested. Existing salon
navigation, authentication, pricing and booking paths are preserved.

## Implemented

- Per-business CRM enable/disable at `/settings/modules`, restricted to current
  active business administrators. Disable preserves all records.
- Independent contacts, with name and optional email/international phone. A
  contact can have many enquiries and needs no password or login account.
- Exact email/phone duplicates rejected within a tenant, including concurrent
  creates. Emails are normalized to lowercase; phone formatting is normalized to
  international `+` form. Names alone are not treated as proof of duplication.
  Duplicate responses do not reveal inaccessible contact details.
- Contact editing and archiving, enquiry creation, assignment, requirements,
  source, status and required closure outcome.
- Enquiry notes, activity history, date-only follow-ups, completion and overdue
  filters. Follow-ups belong to the enquiry and follow its current assignment.
- Server pagination and search for contacts, enquiries, tasks, activity and
  salesperson/contact selectors.
- Administrators/managers see the tenant's CRM records. Staff see contacts they
  own or contacts linked to their assigned enquiries; they may edit only their
  own contacts. Staff can work only on enquiries assigned to themselves and cannot
  assign another salesperson. Customer accounts and platform-console users have
  no CRM access. Teams/custom permission bundles are a later milestone.
- Non-null tenant IDs, composite tenant foreign keys, RLS on all new tables,
  transactional audit records and optimistic edit conflict detection.

This is enquiry tracking. NEW / CONTACTED / QUALIFIED / CLOSED are initial fixed
enquiry statuses, not the future configurable opportunity pipeline. Follow-ups
are manually tracked; no automatic reminders, scheduler or retry worker is enabled.

## Additive migration and rollout

`prisma/migrations/20260923090000_crm_foundation/migration.sql` adds five tables,
one enum and a composite User uniqueness constraint. It drops no existing table
or column and rewrites no existing customer/account data. CRM defaults to disabled.
The migration uses the existing `app.tenant_match` RLS function.

1. Review and apply the migration through the existing controlled database
   deployment process. Do not use a reset or `db push` on an existing database.
2. Generate the Prisma client and deploy the application together with the schema.
3. A business administrator enables CRM under Settings → Modules.
4. Create a contact, create an enquiry, assign a salesperson and add a follow-up.
5. Verify staff and tenant boundaries in the target staging environment before
   enabling CRM for additional tenants.

On 2026-09-23, following the user's explicit request to apply migrations, this
migration was deployed to the configured Supabase database with `prisma migrate
deploy`. It was the only pending migration. Post-deployment migration status was
up to date and a read-only schema diff reported no differences. Existing record
counts were unchanged; no CRM demo/test records were added to that database.
CRM remains disabled by default until a business administrator enables it.

Before deployment, the incremental migration was tested on an isolated,
disposable local PostgreSQL instance initialized with the pre-change schema and
existing RLS. All write-based workflow tests use the disposable database.

`CrmContact.legacyUserId` is an optional tenant-safe bridge for a later, reviewed
salon customer import. No automatic backfill or merge occurs. Existing appointment
customer IDs still refer to User. New restrictive CRM foreign keys intentionally
prevent legacy seed/reset/user-delete operations from silently deleting referenced
CRM data; reset/import tools need a separate CRM-aware design before broader use.

## Identity and industry extension roadmap

1. Business accounts and contact/account relationships are implemented in milestone
   2 below. Purchasing can later link supplier profiles to them. Authentication
   `Account` and platform `Organization` remain separate from CRM companies.
2. Opportunities and configurable pipelines are implemented in milestone 3 below.
   Next, deliberate contact merging needs relation reassignment, permissions and history. Shared phone/email
   exceptions require an explicit duplicate policy before relaxing uniqueness.
3. Migrate login identity separately: introduce tenant memberships, backfill from
   existing User tenant/role assignments, verify membership-based access, then
   migrate sessions and staff references. Keep current login available during the
   transition. Never link identities purely from unverified matching contact data.
4. Move service booking, inventory/purchasing and workforce operations behind
   module boundaries incrementally, with regression tests for each extraction.
5. Real estate owns developments, units, listings, viewings, reservations and
   bookings. It consumes CRM contacts/opportunities; it must not overload
   AppointmentOrder or CRM status fields to represent property bookings.
6. Introduce separate billing/payment models with explicit document currency,
   exact monetary precision, receipt allocations and reversals. Existing integer
   cents and appointment totals are not a general accounting ledger.

## Lia boundary

Lia was inspected read-only. Its `docs/APPOINTMENT_ADAPTER_CONTRACT.md` describes
provider operations, scoped identity, confirmation and final availability/
idempotency checks. It is an integration reference, not an existing CRM contract.

The later CRM adapter must map one authorized Lia project to one business tenant
(multiple projects may target a business), authenticate a service actor, enforce
operation capabilities and store idempotency keys and Lia record references.
CRM remains authoritative for business data; Lia owns conversations and flows.
There is no Lia credential, project mapping, webhook or external-write endpoint in
this milestone. No Lia files were changed. Unified login remains a separate plan.

## Verification

No new dependencies are required. `npm run test:crm` uses Node's test runner and
the existing TypeScript compiler for validation/policy and salon pricing checks.

For database tests, use an empty local PostgreSQL database named
`ls_salon_crm_test`, set `CRM_TEST_DATABASE_URL`, then run:

```text
node scripts/prepare-crm-test-db.cjs
npm run test:crm:integration
```

The setup refuses non-local, differently named or non-empty databases. It creates
the current schema, existing/new RLS policies and a non-superuser, non-BYPASSRLS
application role. An optional `CRM_TEST_BASE_SQL` file containing the pre-change
schema tests the full incremental CRM migration instead of generating the current
schema. To test an upgrade from a schema that already includes the first CRM
migration, also set `CRM_TEST_FROM_MIGRATION=20260923120000_crm_business_accounts`.
This setup expects a disposable database with a local trusted test role;
it is not production provisioning guidance.

Database tests cover the complete workflow; raw RLS reads/writes; cross-tenant
foreign keys; staff scopes on details, search and activity; assignments; duplicate
normalization and races; archive behavior; stale edits; concurrent task completion;
audit rollback; disabled/suspended/customer access; and legacy salon relationships.
These checks do not certify every pre-existing salon workflow or the live database.

### HTTP smoke test

After database preparation, run `node scripts/seed-crm-test-demo.cjs` once using
the same local `CRM_TEST_DATABASE_URL`. It creates synthetic `crm-demo` accounts;
it refuses to overwrite an existing fixture. Point a separate application process
at that database's `crm_test_runtime` role, set `APP_ROOT_DOMAIN=localhost`,
`AUTH_TRUST_HOST=true`, `AUTH_URL=http://crm-demo.localhost:3107` and a test-only
`AUTH_SECRET`. Start the built app on `127.0.0.1:3107`, then set
`CRM_TEST_HTTP_ORIGIN=http://127.0.0.1:3107` and run:

```text
node --test tests/crm.http.test.cjs
```

The synthetic credentials in the fixture are public test data, not real accounts.
The test verifies actual sign-in, unauthorized access, module enablement, malformed
JSON, CRM writes, staff access, activity and server rendering for CRM and existing
appointment pages. It does not provide visual or browser interaction coverage.

Verified for milestone 1: Prisma schema/client generation; the additive
migration on a pre-CRM schema; 5 unit/regression tests; 10 PostgreSQL integration
tests; 1 real HTTP workflow test; TypeScript; targeted ESLint; and a production
build. Build required network access for the application's existing Google Fonts.
Visual browser QA is explicitly deferred at the user's request.

### Read-only deployment verification

Set `CRM_VERIFY_CONFIGURED_DATABASE=1` and run `npm run test:crm:migration` to
verify the database configured by `DATABASE_URL`. These checks run inside a
read-only transaction and add no fixtures. They verify all three deployed migration
checksums/history, all eleven forced RLS policies, nineteen validated composite foreign
keys and the runtime database role's lack of superuser/RLS-bypass privileges.
All four deployment tests passed on the configured Supabase database after rollout.
Unit tests and TypeScript checks also passed again during deployment.

## Milestone 2 — business accounts and contact relationships

- `/crm/accounts` supports paginated search, create, edit, archive and restore.
  Accounts store company name, email, international phone, website and notes.
- `CrmAccount` is independent of login accounts, platform organizations and
  suppliers. Identical company names or shared email/phone values are allowed;
  they are not automatically treated as the same legal/business entity.
- Contacts can link to multiple accounts, and accounts can have multiple contacts.
  Manage these relationships on the contact page; inspect permitted contacts on
  the account page. Removal requires confirmation, retains both records, and is
  recorded in audit history. Repeated link/unlink requests do not duplicate audits.
- Administrators/managers can access tenant accounts. Staff can see accounts they
  own or accounts linked to contacts they can already access; only account owners
  and managers can edit account fields. Account visibility or ownership never
  grants access to an otherwise private contact.
- Linking requires an editable contact and an already-visible account. A guessed
  account ID cannot grant access. Archived accounts/contacts reject new links;
  existing relationships remain visible and can be removed by the contact owner
  or a manager. List totals and pagination respect contact-level permissions.
- Account edits use version checks. Account and relationship changes require
  transactional audit entries. The two new tables force tenant RLS; composite
  foreign keys prevent cross-tenant owners and relationships.

The additive migration is `20260923120000_crm_business_accounts`. It creates two
tables with indexes, foreign keys and policies, without altering existing data.
The full upgrade from the previous CRM schema passed in disposable PostgreSQL,
along with 6 unit/regression and 16 database integration tests. The real HTTP
workflow test passed against the production build, covering account creation,
linking, inherited visibility, unauthorized unlinking, and account page responses.
Prisma validation/client generation, TypeScript and targeted ESLint also passed.
Visual browser testing remains deferred.

On 2026-09-23, `prisma migrate deploy` applied the business-account migration to
the configured Supabase database. All four read-only deployment checks passed
against both CRM migrations, seven RLS-protected tables and ten composite foreign
keys. Migration status is up to date and schema diff reports no differences.
No test fixtures were inserted into Supabase; CRM enablement remains a per-business
administrator action. Application hosting deployment is separate from this schema
rollout and has not been performed.

## Milestone 3 — opportunities and configurable sales pipelines

The design follows the common CRM pattern of configurable sales processes,
stage probabilities, owned opportunities, expected close dates and explicit
won/lost outcomes. Reference documentation reviewed:
[Salesforce stage configuration](https://help.salesforce.com/s/articleView?id=000384827&language=en_US&type=1),
[Odoo pipeline analysis](https://www.odoo.com/documentation/18.0/applications/sales/crm/performance/win_loss.html),
and [SugarCRM sales console](https://support.sugarcrm.com/documentation/sugar_versions/25.1/sell/application_guide/user_interface/dashboards_dashlets/sales_console/).
This implements those shared concepts, not all features of those products.

- `/crm/pipelines`: managers/admins create multiple business-specific pipelines.
  A new-pipeline form offers editable sample stages; the actual stages and board
  columns come from tenant data. Managers rename/reorder stages, change colours
  and default probabilities, and archive/restore stages or whole pipelines.
- Each pipeline retains at least one active OPEN, WON and LOST stage. WON is
  100%, LOST is 0%, and OPEN is 0–99%. A stage in use cannot change outcome type.
  Existing stages are archived rather than deleted; deals remain readable and
  can move out to an active stage/pipeline. No automatic data backfill occurs.
- `/crm/opportunities`: Kanban and paginated table views share pipeline, search,
  salesperson, outcome and sort filters. Each board column pages independently
  and displays the full matching count. Drag/drop and the accessible stage
  selector call the same version-checked move operation. Lost moves require a
  reason; errors refresh the board instead of pretending the move succeeded.
- Opportunities require a contact, owner, pipeline/stage, expected close date,
  amount and currency, with an optional business account and description.
  Amounts use `Decimal(18,4)` and JSON decimal strings; they are not integer salon
  cents. Currency is explicit per deal; display respects business number formatting
  and preserves all stored decimal places. There is no exchange-rate conversion,
  cross-currency aggregation or accounting entry in this milestone.
- Stage probability is copied to the opportunity on creation/move and can be
  overridden for open deals. Changing a stage default does not rewrite existing
  opportunities. Closing records a timestamp; reopening clears it and the
  current loss reason while retaining the previous outcome in history/audit.
- An open enquiry can be converted once. Concurrent/repeated conversions reuse
  the same opportunity. Its contact is preserved, and source enquiry history and
  follow-ups remain intact; conversion does not silently close the enquiry.
  Opportunity history includes notes and stage transitions with loss reasons.
- Staff work on assigned opportunities. Assignment makes that deal's contact and
  optional account visible but does not permit editing their master data or
  expose other contacts at the account. Reassignment revokes derived access when
  no other ownership, enquiry or opportunity grants it. Managers retain tenant-wide
  access. All changes and required audit/history entries share a transaction.
- New models live in CRM. `sales-service.ts` reuses the module's authorization,
  serializable transactions and audit boundary; HTTP routes remain thin adapters.
  Future industry modules should reference opportunities, not repurpose their
  sales stages as bookings, inventory movements or accounting records.

`20260923160000_crm_sales_pipelines` is additive: four new tables and one enum,
tenant RLS, composite foreign keys (including pipeline/stage consistency), and
amount/probability check constraints. The upgrade from milestone 2 was exercised
against disposable PostgreSQL with a non-bypass runtime role. Nine unit tests
and 25 integration tests pass, including race conditions, stale writes, conversion,
permissions, archive behavior, precise money and required-audit rollback.
The production build, TypeScript, targeted ESLint and real authenticated HTTP
workflow also passed. HTTP checks cover pipeline permissions, conversion,
loss-reason validation, optimistic conflicts, filtered lists, notes, disabled CRM,
new page responses and existing appointment page rendering.

On 2026-09-23, the sales-pipeline migration was applied to the configured Supabase
database using `prisma migrate deploy`. All four read-only deployment checks
passed across three CRM migrations, eleven forced-RLS tables and nineteen
validated composite foreign keys. Migration status is up to date and the schema
diff reports no differences. No fixtures or pipelines were added to Supabase.
An administrator enables CRM, then a manager creates a pipeline to start using
opportunities. Application hosting deployment has not been performed.

Forecast dashboards, bulk changes, automated stage actions, custom fields and a
forecasting ledger remain later work. Activities and calendar are covered below.
Visual browser/drag interaction QA is explicitly deferred by the user.

## Milestone 4: staff activities, customer interactions and calendar

The workflow draws on [SugarCRM call management](https://support.sugarai.com/documentation/sugar_versions/25.1/sell/application_guide/calls/),
[Salesforce call logging](https://help.salesforce.com/s/articleView?id=sf.copilot_actions_ref_log_a_call.htm&language=en_US&type=5)
and [Odoo's complete-and-schedule-next pattern](https://www.odoo.com/documentation/14.0/applications/productivity/discuss/overview/plan_activities.html).
It implements an operational staff workspace; it does not claim feature parity
with those products.

- **My Work** (`/crm/activities`) contains tasks, calls, meetings and manually
  logged emails. Filter by personal/accessible work, staff, type, status,
  due date or due reminders. Lists and histories are paginated. Activities have
  their own assignee, priority and instructions, independent of deal ownership.
  Contact, enquiry and opportunity pages embed the relevant activities.
- Schedule all-day work or a timed activity, log something that already happened,
  mark work in progress, cancel with a reason, or complete with an outcome and
  summary. Calls capture direction, actual time and optional duration. The next
  callback can be scheduled in the same transaction as completion; stale or
  concurrent requests cannot create duplicate next follow-ups.
- Staff assigned an open activity can read the customer context and previous
  shared summaries without acquiring access to another salesperson's private
  opportunity fields or notes. Completing/cancelling their last assignment removes
  that derived customer access. They retain their own completed activity record.
  Contact master-data editing still requires contact ownership or management access.
- Completed interaction summaries are shared with staff who currently have access
  to that customer, across the customer's activities. Preparation instructions,
  internal activity notes and deal notes retain their narrower permissions.
  The form labels this distinction. Completed outcomes are retained; corrections
  can be appended as internal notes. Do not place private preparation in a shared
  customer summary.
- Managers can delegate and reassign activities; only the assignee or a manager
  can change one. A deal owner can read delegated work on their deal but cannot
  change another assignee's work unless they are a manager. Reminder snooze/dismiss
  belongs to the assignee. Reassignment and rescheduling reset reminder dismissal.
- **In-app reminders** appear in the CRM banner and My Work. The banner refreshes
  every 60 seconds while visible and when the window regains focus. Snooze for
  15 minutes, one hour or one day, or dismiss without completing the activity.
  There is no background delivery, email, push notification or outbound calling
  in this milestone. Email is an interaction log, not an email-sending feature.
- **Activity calendar** (`/crm/calendar`) reuses installed Syncfusion EJ2 through
  `components/business-calendar.tsx`: day, week, month and agenda, filtered staff
  work, open-activity drag rescheduling and click-to-schedule/detail. The business
  time zone and week-start settings apply; all-day dates remain dates. Timed
  values are stored as instants. Nonexistent or ambiguous daylight-saving local
  times are rejected rather than guessed. Calendar queries are bounded to 62
  days and load at most 500 matching activities, with an explicit truncation
  message directing users to narrow filters or page through My Work.
- Opportunity Kanban cards and list rows show overdue activity counts calculated
  by the server within the user's access scope. Timed work becomes overdue after
  its start; all-day work becomes overdue after its business due date.
- The API lives under `/api/crm/work`, with completion, cancellation, reminder and
  history operations, plus `/api/crm/contacts/:id/interactions`. `work-service.ts`
  reuses the CRM authorization, serializable transaction/retry and required audit
  boundary. Validation, time conversion and UI are separate from persistence.
  The shared calendar component has no CRM or salon persistence dependency.

### Activity upgrade and compatibility

`20260924090000_crm_activity_workspace` extends `CrmTask` so existing follow-ups
remain the same records. It adds an immutable activity-event table, statuses,
assignment, optional opportunity linkage, schedules, summaries and reminders.
The migration runs transactionally and backfills existing contacts, assignees,
completion states and timestamps. Unknown historical authors and summaries stay
unknown. It does not invent calls or import fixtures into the configured database.
Composite foreign keys enforce tenant and parent/customer consistency. A deal
with activities cannot change its contact and move past interactions to another
customer. All new tables force tenant RLS.

Legacy enquiry follow-ups inherit subsequent enquiry assignment until explicitly
edited through the new workspace. New activities keep their explicit staff
assignment when the parent deal/enquiry is reassigned. Database invoker triggers
preserve old application insert/completion/reassignment writes during rollout;
they do not bypass tenant RLS. The legacy task API remains compatible for inherited
follow-ups, and `/crm/tasks` opens My Work.

The upgrade fixture in `tests/fixtures/crm-before-activities.sql` runs only in the
guarded disposable test database. To exercise the upgrade, prepare a schema dump
from the previous milestone, set `CRM_TEST_BASE_SQL` to that dump,
`CRM_TEST_BASE_DATA_SQL` to the fixture, and `CRM_TEST_FROM_MIGRATION` to the activity
migration before running `scripts/prepare-crm-test-db.cjs`. Set
`CRM_TEST_EXPECT_UPGRADE_FIXTURE=1` when running the integration suite.

Next candidates are automatic activity sequences/escalations, background reminder
delivery, recurring meetings/attendees, email/telephony integration, external
calendar sync and activity reporting. Those should extend this activity boundary
with adapters and explicit delivery state, rather than add salon-specific fields
or make opportunity stages perform accounting/inventory operations.

### Verification and rollout

On 2026-09-23, all 53 checks passed: 11 unit tests, 36 disposable-database
integration tests (including a populated legacy upgrade), one authenticated HTTP
workflow, and five read-only checks on the configured Supabase database. The
production build, TypeScript and targeted ESLint also passed. HTTP verification
covers staff call completion, atomic next callbacks, reminders, shared history,
overdue opportunity counts, module access and new page responses. It does not
exercise browser hydration, calendar drag gestures or visual layouts; that QA
remains deferred at the user's request.

The activity migration was applied with `prisma migrate deploy`. All 74 migrations
are current, the Prisma schema diff is empty, and the deployment checks verify
four CRM migration checksums, twelve forced-RLS tables, twenty-seven validated
composite foreign keys and both invoker compatibility triggers. No test fixtures
were added to Supabase. Application hosting deployment has not been performed.

## Milestone 5: activity overview and follow-up coverage

`/crm` now opens `/crm/overview`, with an Overview link in CRM navigation and the
sidebar. This follows the activity reporting pattern documented in
[Salesforce Activity Reports](https://help.salesforce.com/s/articleView?id=analytics.reports_activity.htm&language=en_US&type=5)
and [Odoo's Activities Analysis view](https://github.com/odoo/odoo/blob/19.0/addons/crm/report/crm_activity_report_views.xml).

- Staff see their assigned work. Managers can switch between their own work and
  team reporting, then filter by assignee and activity type. Team reporting is
  checked on the server; owning a deal with delegated activities does not grant
  team-report access. All aggregate and detail queries remain tenant-scoped.
- Current workload includes open, overdue and due-today counts. Completed work
  uses a separate inclusive date period, defaulting to the last 30 business
  calendar dates. The maximum period is 366 dates. Changing the completion period
  does not hide current backlog. Overdue and due-today counts can overlap for timed
  work; they are not additive categories.
- Completions are counted by `completedAt`, the date work was marked complete or
  logged, in the business time zone. They are credited to the activity assignee,
  not the user who clicked Complete. A backdated interaction's `occurredAt` does
  not change when it was recorded in this operational report. Activity-type and
  call-outcome breakdowns use the same selection. Legacy completed tasks count
  without inventing missing outcomes or customer summaries.
- Managers have a paginated staff workload table including zero-work staff and
  inactive assignees with outstanding work. Counts use server aggregates, not
  sums of the first page. Cards and workload counts link to filtered My Work lists;
  completion links preserve the report's business-date period.
- The follow-up gap list shows open opportunities in active pipelines/stages with
  active contacts and **no directly linked open activity**, regardless of activity
  type, date or assignee. A delegated or overdue open activity still provides
  coverage. Completed and cancelled activities do not. Source-enquiry tasks and
  contact-only work do not count as opportunity-specific coverage. The list uses
  the selected deal owner, is paginated by earliest expected close, and offers
  Schedule follow-up. Activity type and completion-period filters do not affect
  this list, as its explanatory text states.
- Read-only APIs are `/api/crm/reports/activities`, `/staff` and `/follow-up-gaps`.
  `report-service.ts` uses the existing CRM membership/module checks and transaction
  boundary. No external messages, automatic reassignment or scheduled jobs run.
- Business-date boundaries handle daylight-saving transitions that skip midnight
  and skipped calendar dates. Calendar date-window queries share the same boundary
  helper; explicit appointment/activity time entry continues to reject ambiguous
  or nonexistent local times.

This milestone uses the existing schema and indexes; no migration is required.
Browser interaction/visual QA and application hosting deployment remain deferred.
Automatic activity plans, escalation rules and background notification delivery
remain separate next milestones.

Verification on 2026-09-23: 59 tests/checks passed (13 unit, 40 disposable-database
integration, one authenticated HTTP workflow and five read-only configured-database
checks). The production build, TypeScript and targeted ESLint passed. HTTP coverage
includes report access restrictions, totals, call outcomes, follow-up gaps,
completion-period drill-through and overview page rendering. All 74 database
migrations remain applied, with no Prisma schema differences. The isolated test
server and disposable database were stopped after verification.

## Milestone 6: reusable activity plans

Activity plans use the launch-date scheduling pattern described in
[Odoo's activity-plan documentation](https://www.odoo.com/documentation/19.0/applications/sales/crm/optimize/utilize_activities.html).
The implementation schedules a reviewed set of activities up front; it is not a
conditional workflow engine or background message sender.

- `/crm/activity-plans` provides searchable, paginated active/archived plans.
  Managers create and edit templates; staff can read and apply them. Templates
  support 1–12 ordered steps with title, type, calendar-day offset (0–365 days),
  priority, instructions, call direction and optional local reminder time.
  Templates are shared configuration visible to CRM staff, so their instructions
  should be reusable guidance rather than private information about a customer.
- Apply a plan from My Work, a contact/enquiry/opportunity's activity list, or the
  plan list. Select the target, start date and responsible staff member, then
  preview all deadlines and reminder times before scheduling. Staff can assign
  only themselves; managers can choose another active member of the business.
  Parent/customer matching and current access are checked again on the server.
  Closed enquiries and won/lost or archived opportunities cannot receive new plans.
- All steps become independent all-day activities at launch, including later-due
  steps. Offsets include weekends and holidays. A reminder, when configured, uses
  the business time zone on that step's due date. Ambiguous/nonexistent DST times
  reject the launch with an explanation. Staff may subsequently schedule a
  specific activity time through the usual activity editor and calendar.
- Generated work uses the existing activity permissions, outcomes, reminders,
  customer history and required audit trail. My Work shows the original plan name
  and step number, supports a launch filter, and activity detail links to the
  accessible activities from the same launch. The filter does not widen access.
- Applying a plan creates its snapshot and all activities atomically. Retries with
  the same request key and payload by the same actor return the same launch.
  Changing a payload with a used key returns a conflict. Separate concurrent
  requests cannot apply the same plan twice to the same target while its prior
  launch still has open/in-progress activities. A plan may be deliberately applied
  again after every prior activity is complete or cancelled.
- Each launch preserves its name, version, input and resolved schedule. Editing
  or archiving a template affects future launches only. Activities remain editable
  through normal staff permissions; completing one does not automatically cancel,
  reschedule or trigger the other steps. Stop unwanted work by cancelling the
  relevant activities, retaining each cancellation reason and history.
- Email steps are manual work items; reminders use the existing in-app delivery.
  There are no outbound messages, telephony actions, automatic stage triggers,
  conditional branches, business-day calendars or per-step assignee overrides.
  Completion-triggered suggestions are added in milestone 7 below. Escalation
  rules and background notifications remain later work.

The additive migration `20260924120000_crm_activity_plans` creates
`CrmActivityPlan` and `CrmPlanLaunch`, plus nullable activity-origin fields.
Existing activities remain unchanged. Both new tables force tenant RLS, composite
foreign keys enforce tenant ownership, and unique keys protect request/step
identity. Template definitions and launch snapshots are bounded JSON validated by
Zod; tasks remain relational records in the existing activity service. HTTP routes
are thin adapters. The bounded multi-step transaction has a 20-second timeout to
allow audited launches over the hosted database connection.

Verification on 2026-09-23: all 66 tests/checks passed (14 unit, 46 database
integration, one authenticated HTTP workflow and five read-only deployment checks).
Coverage includes maximum-size launches, same-key retries, competing requests,
template snapshots, archive/stale-write handling, authorization, tenant RLS,
foreign-key rejection, DST validation and required-audit rollback. The production
build, TypeScript, Prisma validation and targeted ESLint passed.

The plan migration was applied to the configured Supabase database with
`prisma migrate deploy`. All 75 migrations are current and the Prisma schema diff
is empty. Deployment verification covers five CRM migration checksums, fourteen
forced-RLS tables and thirty validated composite foreign keys. No templates or
test fixtures were added to Supabase. The isolated test server and database were
stopped. Application hosting deployment and visual browser testing remain deferred.

## Milestone 7 — reviewed, outcome-based follow-up rules

Managers configure rules at `/crm/follow-up-rules`: completing a particular
activity type with a particular outcome suggests one next activity. For example,
an unanswered call can suggest another call tomorrow with a morning reminder.
This builds on the suggested/triggered next-activity pattern described in
[Odoo's activity documentation](https://www.odoo.com/documentation/19.0/applications/sales/crm/optimize/utilize_activities.html).

- Each business has at most one rule per type/outcome, including archived rules.
  Edit or restore the existing rule to change its trigger. Managers configure;
  CRM staff can read definitions. Configuration is shared guidance and should
  not contain private customer details.
- Rules reuse activity-plan step validation and editor fields: title, activity
  type, priority, instructions, call direction, 0–365 calendar days after
  completion, and optional local reminder time. The next activity keeps the
  current customer, parent record and assignee. Days include weekends and
  holidays. Dates use the business's current local date when completion is
  saved, independently of the recorded interaction's occurrence date.
- The completion form previews the suggestion. Staff choose to create it or
  skip it with a required reason; skipping also permits a manual follow-up.
  A rule and a manual follow-up cannot both run from the same completion.
  Rules create normal all-day work items, including manual email tasks.
  Staff can subsequently edit their times, reminders and other details normally.
- Generated activities record the rule ID, name, version and chain depth.
  Limits of 1–10 consecutive generated activities prevent indefinite retries;
  depth carries across different rules in the same chain. An explicit manual
  activity starts a new chain. Updating or archiving a rule affects future
  completions, including work already open, but does not alter generated work.
- The server rechecks permissions, activity/rule versions, outcome, schedule
  and current related records. Missing or stale reviews return a conflict so
  staff refresh before completing. Closed enquiries, won/lost opportunities,
  archived pipelines/stages/customers and inactive assignees block generation.
  Reaching the chain limit or an ambiguous/nonexistent daylight-saving reminder
  time also blocks generation. Staff may still complete with an audited skip.
  A same-day reminder whose time has passed becomes due immediately.
- Completion, generated work, activity history and required audit entries share
  one transaction. Concurrent requests cannot create duplicate follow-ups.
  Delegated staff retain the customer access needed to continue work without
  gaining access to private parent details. Existing tenant and assignment
  boundaries apply to every generated activity.
- Upfront activity-plan steps do not trigger these rules, avoiding duplicate
  sequences. Logging a past interaction, cancelling work and the legacy quick
  task-completion API also do not trigger them. Legacy completion has no outcome;
  use the activity workspace for reviewed outcome-based follow-ups.

The additive migration `20260924150000_crm_follow_up_rules` adds one forced-RLS
configuration table and four activity-origin fields. Existing activities start
with no rule origin and depth zero. A composite foreign key prevents cross-tenant
origins; database checks enforce complete origin metadata and bounded depth.
No background worker, outbound messaging, stage trigger or escalation engine is
introduced. Background delivery and escalation remain separate future work.

Verification on 2026-09-23: all 75 tests/checks passed (15 unit, 54 database
integration, one authenticated HTTP workflow and five read-only deployment
checks). Coverage includes reviewed completion, concurrent duplicate prevention,
chain limits, manual overrides and skip audits, stale reviews, archived/closed
records, inactive assignees, delegated permissions, tenant RLS, composite foreign
keys, plan/past-log exclusions and complete rollback on required-audit failure.
The incremental migration was exercised over the pre-activity schema and legacy
fixture. Production build, TypeScript, Prisma validation and targeted ESLint passed.

The rule migration was applied to the configured Supabase database using
`prisma migrate deploy`. All 76 migrations are current and the Prisma schema diff
is empty. Read-only verification covers six CRM migration checksums, fifteen
forced-RLS tables and thirty-one validated composite foreign keys. No rules or
test fixtures were added to Supabase. The isolated test server and database were
stopped. Application hosting deployment and visual browser testing remain deferred.

Implementation checkpoints: `a50e1fe` (backend, migration and database tests) and
`1ab763c` (configuration UI, completion review and authenticated HTTP coverage).

## Legacy default tenant retired — 2026-09-27

Businesses are provisioned explicitly. There is no single-business fallback or
default business in the runtime. The platform tenant remains the administrative
control plane and is the only tenant excluded from the business list.

Migration `20260927090000_retire_legacy_default_tenant` removes the historical
`tenant_default` / `default` placeholder only when it has no linked tenant-owned
records. The migration locks the parent row and checks tenant-owned tables with
transaction-local RLS bypass before deleting, preventing accidental cascading
deletion and concurrent creation of foreign-key references. It aborts if data
must first be reviewed or reassigned. Applied historical migrations remain
unchanged; a fresh installation finishes without their obsolete placeholder.
New businesses named `default` have no special handling and appear normally.

Supabase preflight found the legacy tenant empty. The retirement migration was
applied successfully, with all 77 migrations current and no Prisma schema drift.
Three disposable-database tests passed: empty retirement preserves other tenants
and the platform admin, populated retirement rolls back even under a non-bypass
RLS role, and repeat execution preserves an explicitly provisioned business.
All six read-only deployment checks, TypeScript and targeted ESLint passed.
No application hosting deployment was performed.

Run the focused migration tests against the prepared disposable database with
`node --test tests/tenant-cleanup.integration.test.cjs` and the usual guarded
`CRM_TEST_DATABASE_URL` from the CRM testing instructions above.

## CRM interface standardization � 2026-09-28

All CRM lists, editors, reports, calendar controls, plan/rule screens and embedded
sections now share CRM-scoped layout components. Fixed choices use Radix dropdowns,
secondary filters use a common popover, page headers keep save/cancel actions
together, and named sections have consistent cards and spacing. History uses the
shared timeline. Pagination shows record ranges on the left, page controls in the
center and page size on the right, stacking inside narrow sections. These wrappers
do not change the other application modules or the CRM APIs and authorization.

Local verification: 19 unit tests and 11 intercepted browser tests passed. Browser
coverage includes header saves, dependent dropdowns, required-field validation,
activity completion, contact permissions, archive confirmation, account linking,
filter context and pagination. A read-only staging-data preview checked 27 CRM
routes at desktop/mobile widths with no runtime errors or document overflow;
representative light/dark screenshots were inspected. Hosted changes were blocked
in the preview; all mutation tests used intercepted fixtures.

Production build, TypeScript, targeted ESLint and whitespace checks also passed.


## CRM shared record views (2026-09-29)

Extended the project detail/edit-panel pattern across CRM records, activities,
plans, rules, configuration, quotations and templates. See CRM_RECORD_VIEWS.md.
Optional document tabs are selected in application composition; core CRM keeps
its extension boundary. No database migration or permission-policy change.
Local UI verification is separate from hosted acceptance after deployment.


## Default enquiry conversion stage (2026-09-29)

Pipeline configuration now supports one active open default for enquiry
conversion, using the shared edit panel and dropdown. Existing records and
direct opportunity creation retain their behavior. See CRM_CONVERSION_DEFAULT.md
for migration, constraints and local verification. Hosted deployment is pending.


## Platform allowances and tenant module activation (2026-09-30)

Stage 1 adds platform-controlled module allowances above tenant activation for
CRM, Real Estate, Sales Documents and Payment Plans. Shared controls cover
provisioning and existing tenants; server checks, dependencies and required audit
records enforce both layers. Existing activation choices are preserved.
See TENANT_ACCESS_CONTROL.md for migration, verification and remaining role/scope
stages. Changes and both pending migrations are local; not deployed.


## Tenant access Stage 2 (local, 2026-09-30)

Tenant access roles now restrict the existing Staff/Manager account authority across CRM, projects and sales documents. Settings > Access roles provides templates, an action matrix and user assignment; new staff creation supports an initial access role. Typed server requirements cover reads, mutations, exports and generated work, with indexed current-role resolution, forced RLS and transactional audits. Existing users retain legacy access until assigned. The last active tenant administrator is protected. See docs/TENANT_ACCESS_CONTROL.md for configuration, migration and validation details. Not pushed or deployed. Next: indexed own/assigned, managed-team and all-tenant record scopes.


## ERP identity and shared UI foundation (2026-10-03)

Repository renamed to alvinleigia/ls-erp. Neutral presentation components now live in components/erp; CRM adapters preserve authorization and existing workflows. Product branding and tenant-specific invitation/invoice defaults were updated locally. Build, TypeScript, lint, 30 browser regressions and 20 unit checks passed. Legacy module migration remains incremental. See ERP_STANDARDIZATION.md for scope and the pending Vercel Git reconnection, which requires the account GitHub Login Connection. Application changes are not pushed or deployed.

Vercel Git reconnection follow-up (2026-10-03): user reconnected the project; API verification confirms alvinleigia/ls-erp, repository ID 1279282190 and production branch main. The earlier connection blocker is resolved.


## ERP Phase 3 - Inventory module boundary (2026-10-03)

Inventory is independently platform-allowed and tenant-activated, with per-resource access-role checks across APIs, views, stock side effects and dashboard inventory data. A configuration-only migration preserves existing tenant access. Validation used disposable PostgreSQL with enforced RLS and intercepted browser fixtures. See ERP_STANDARDIZATION.md for migration order, configuration, validation, remaining name references and the next Services increment. Not pushed or deployed.


## ERP Phase 2 resumed - Inventory UI adoption (2026-10-03)

Phase sequencing is corrected: extracting shared ERP components did not complete Phase 2. Inventory products, categories, suppliers and purchase orders now adopt shared list layouts, pagination, read-only record panels and separate sectioned draft forms with fixed Save/Cancel actions. Delete and receiving confirmations reuse the same control. Server-backed record pickers replace capped preloads; supplier notes survive unrelated edits. Prior Phase 3 Inventory access work is retained. Services, Appointments, Leaves/Shifts and Dashboard/Reports UI adoption remain in Phase 2; Services is next. See ERP_STANDARDIZATION.md for scope and validation. Changes remain local; not pushed or deployed.


## ERP Phase 2 - Services UI adoption (2026-10-03)

Services, packages and service categories now reuse shared ERP list layouts, read-only record panels, sectioned draft forms, dropdowns, confirmations and pagination. Category and package-service choices search the server rather than preloading only 100 records. Existing tax/pricing, package payloads and access behavior remain in place. Build, TypeScript, targeted lint and four intercepted browser workflows passed; desktop/mobile screenshots were inspected. No hosted mutations, new migrations, push or deployment. Phase 2 continues with Appointments, then Leaves/Shifts and Dashboard/Reports. See ERP_STANDARDIZATION.md.


## ERP Phase 2 - Appointments UI adoption (2026-10-03)

Appointments and coupons now adopt shared ERP layouts, filters, dropdowns, centered pagination, read-only summaries and separate draft panels with fixed actions. Booking summaries use saved pricing/tax snapshots and scheduled times. Shared footers support multiple actions and narrow-screen wrapping; the shared time picker uses dropdowns. Existing booking APIs, stock/pricing rules, invoices and access checks are preserved. Production build, TypeScript, targeted lint and 14 distinct intercepted browser workflows passed across final runs; the new-booking focus-timing test passed three repeats after correction. Desktop/mobile screenshots were inspected. Enabled Syncfusion calendar behavior still needs hosted verification. Existing capped lookup preloads remain a follow-up. No new API/schema changes, hosted mutations, push or deployment. Phase 2 continues with Leaves/Shifts, then Dashboard/Reports. See ERP_STANDARDIZATION.md.


## ERP Phase 2 - Leaves and Shifts UI adoption (2026-10-03)

Leaves definitions/groups/requests/approvals and Shifts templates/schedules/recurring plans/roster now adopt shared ERP layouts, controls, pagination, read-only summaries and separate sectioned drafts. CRM and leave history share the neutral timeline; workflow dialogs keep reviewed actions visible on narrow screens. Existing approval/conflict and scheduling API payloads are preserved. Thirteen intercepted Leaves/Shifts browser workflows and 21 CRM record regressions passed across final runs; desktop/mobile screenshots were inspected. Targeted ESLint passed. See ERP_STANDARDIZATION.md for build verification and retained lookup/calendar limitations. No new API/schema changes, hosted mutations, push or deployment. Phase 2 continues with Dashboard/Reports before further Phase 3 access expansion.

Leaves/Shifts final verification: production Next.js build and standalone TypeScript exited 0; targeted ESLint and whitespace checks passed. All 13 Leaves/Shifts browser checks passed together in the final run. Changes remain local.


## ERP Phase 2 - Dashboard and Reports UI adoption (2026-10-03)

Dashboard, Coupon usage and Audit logs now reuse shared ERP headers, sections, filters, dropdowns, pagination and read-only detail panels. Complete custom date ranges, refresh/loading/errors and cancelled obsolete requests preserve clear report state. Existing calculations, report role guards and server pagination remain intact. Production build, targeted lint and four intercepted browser workflows passed; chart animation settling was checked in a follow-up run and desktop/mobile screenshots were inspected. No new API/schema changes, migrations, hosted mutations, push or deployment. The named Phase 2 UI adoption increments are now complete locally; capped lookup and hosted Syncfusion/acceptance checks remain follow-ups. Next is Phase 3 Services/module activation and access expansion. See ERP_STANDARDIZATION.md for scope and limitations.


## ERP Phase 3 - Services activation and access (2026-10-04)

Services resumes Phase 3 after local Phase 2 UI adoption. Services/catalog categories now use platform allowances, tenant activation, resource/action permissions and current-user tenant-scoped API guards; legacy ADMIN/MANAGER ceilings remain. Booking catalog use, staff eligibility, maintenance and dashboard catalog counts respect the module boundary. Saved bookings/invoice PDFs remain readable. Migration 20261003100000_services_module preserves existing tenant access and explicit decisions; apply after the pending Inventory migration before rollout. Build, TypeScript, targeted lint, ten real-RLS integration/migration checks and twelve browser workflows passed; screenshots were inspected. Inventory/module/access/Users/Dashboard regression checks passed across runs. Catalog audits retain the existing best-effort policy; eligibility changes are transactionally audited. See ERP_STANDARDIZATION.md for dependencies, fixes and limitations. Changes and migrations remain local, not pushed or deployed. Next: Appointments activation/access.


## ERP Phase 3 - Appointments activation and access (2026-10-04)

Appointments now has independent platform/tenant activation, booking and coupon
resource permissions, current-user API boundaries, guarded navigation/pages and
permission-aware controls. Service booking changes require Services/read; product
lines require Inventory/read; saved history remains available with Services off.
Cancel/reactivate requires Archive, PDF export requires Export, and email also
requires Edit. Dashboard, coupon reports, appointment/coupon audit snapshots,
maintenance and leave/shift conflict detail responses respect the boundary.
Migration 20261004090000_appointments_module preserves existing tenant access and
explicit decisions; apply after pending Inventory/Services migrations at rollout.
Nine real-RLS integration/migration checks, 25 related integration regressions,
four access/navigation checks and 16 browser workflows passed. Desktop/mobile
screenshots were inspected. See ERP_STANDARDIZATION.md for audit/dependency and
calendar/lookup limitations. No push, deployment or hosted migrations performed.
Next: Phase 3 Leaves/Shifts activation/access.

Appointments final verification: production Next.js build exited 0; standalone TypeScript, targeted ESLint and whitespace checks passed. The disposable local test database container was stopped. Changes remain local.


### Phase 3 - Leaves/Shifts boundaries (2026-10-04)

Leaves/Shifts now use platform allowance and tenant activation, independent of CRM
and each other. Current-user API guards enforce resource actions, personal-request
ownership and direct-report approval limits; page/navigation/action controls match.
Definition/group and template/schedule/plan/roster operations are separately
permissioned. Replacement recurring plans require Archive; staff profile scheduling
mode changes cannot bypass the Shifts switch. Existing saved availability remains
in force for bookings when module screens are disabled. Workforce audits, dashboard
counts and maintenance respect access. See ERP_STANDARDIZATION.md for exact audit,
lookup and partial-roster behavior.
Migration 20261004100000_workforce_modules preserves existing access; future tenants
require allowance. Ten workforce database/RLS/migration tests, 34 related integration
tests and 36 intercepted browser checks pass. Desktop/mobile screenshots inspected.
All changes and pending migrations remain local. Next: remaining Dashboard/Reports,
Users and Settings access boundaries, then separately planned record-scope work.

Workforce final verification: production Next.js build exited 0; targeted ESLint and whitespace checks passed, alongside the four access-policy/navigation tests. Local database tests and browser harness used isolated/mocked data only. No push, deployment or hosted migrations.


### Phase 3 - Core administration boundaries (2026-10-04)

Dashboard, audit reports, user directory, business settings and tax configuration
now have separate access-role permissions. These are shared core capabilities,
not tenant-disableable modules; tenant administrators retain full access. Existing
custom roles need the appropriate new read permissions explicitly granted.
User creation, invitations, role/security changes and staff administration remain
administrator-only. Active staff, managers and customers retain basic self-profile
access without directory access. Current database account/tenant state overrides
stale session role claims on these APIs and business layouts.

Shared core guards, route requirements, navigation filtering and action controls
are reused. Settings and user-detail GET requests no longer create configuration
or staff rows. Business settings and tax writes record before/after audit snapshots;
invitation audits exclude tokens. Tax activation/deletion requires Archive in
addition to Read; Edit alone cannot change status.

Booking/workforce forms use paginated, tenant-scoped directory projections;
catalog/booking forms use a tax lookup; scheduling uses operational settings and
other screens use display preferences. These avoid granting full Users/Settings
access just to fill a dropdown. Existing 100-row client lookup caps remain a
separate follow-up. The audit report applies source permissions/module activation
before count and pagination. Managers see recognized authorized operational
resource events only; security, CRM, unrecognized events and scoped leave-request
snapshots remain excluded from that generic report. Relevant record timelines
remain the place for scoped history. Dashboard staff counts require Users Read.

Validation: 46 core/workforce/appointments/services/inventory database tests pass
(44 initially, two legacy dashboard fixtures updated for the new Dashboard Read
permission and rerun within 21 passing inventory/services tests). An additional
18 Users/Settings tests, four Dashboard tests, six access-role integration tests
and four policy/navigation tests pass. All 34 selected intercepted browser checks
pass (33 initially; one form-navigation timeout passed on isolated rerun).
Read-only Settings and restricted tax-editor screenshots inspected. Targeted
ESLint passes. No live email, hosted data changes, commit, push or deployment.
No new migration is required for this increment; earlier module migrations remain
local. Next: separately planned record-scope expansion in TENANT_ACCESS_CONTROL.md.

Core final verification: production Next.js build exited 0 after retrying a transient Google Fonts connection failure. Build TypeScript and prerendering passed; targeted ESLint and whitespace checks passed. The disposable local test database was stopped.


## Phase 3 - CRM sales record scopes implemented locally (2026-10-04)

Settings > Access roles now includes CRM sales record scope: Existing account
access, Own / assigned records, Own and managed sales teams, or All tenant records.
Existing roles retain account-based behavior. Tenant ADMIN remains tenant-wide;
STAFF remains within assigned-record access even if a broader scope is selected.
Manager accounts can be narrowed through the role. Action permissions still apply.

In CRM > Configuration > Sales teams > Members, a tenant administrator can set
Team access to Team manager for an active Manager account. Ordinary membership
does not grant authority. A managed scope covers records explicitly assigned to
that sales team, plus the manager's own records; it does not expose every record
owned by a member. Role changes, manager revocation and team archival take effect
on subsequent requests without another login. Changes are versioned and audited.

Shared predicates cover enquiries, opportunities, related contacts/accounts,
activities/internal history, quotations/PDF access, selectors, counts, reports and
exports before pagination/aggregation. Parent/referral labels remain masked when
outside the scope. Existing customer-facing completed interaction summaries stay
shared for an accessible contact; private work details/history remain scoped.
Edits retain the record owner and audit the actual manager. Former team members'
visible activities remain attributed in reports; existing assignments may be
preserved on edit, but new assignments still require an allowed active assignee.
Project access, configuration permissions and other ERP module record scopes are
unchanged by this sales-specific setting.

Migration 20261004110000_crm_record_scopes adds TenantAccessRole.crmRecordScope
(default ACCOUNT_ROLE, checked values) and CrmSalesTeamMember.isManager (false).
It rewrites no ownership and promotes no existing members. Apply this and the
pending earlier module migrations BEFORE deploying code that selects these
columns. Only the disposable local database has received this migration.

Validation: 126 database tests passed, including the new scope/migration suite,
CRM, teams, sales reporting, quotations, roles and core boundaries. Two existing
legacy migration checks remain skipped (activity upgrade and lead-source intake).
One contention failure in the parallel run passed in isolation; the complete
serial rerun passed. Thirty unit/policy checks and five intercepted browser checks
passed. Role desktop/mobile and team-manager screenshots inspected. The managed
scope returns five of 10,000 records in 13 SQL statements; authorization is loaded
once per operation, with no per-row permission queries. Production build and
TypeScript passed; targeted ESLint and whitespace checks passed.

Run the new suite with npm.cmd run test:crm:scopes:integration, using only the
local CRM_TEST_DATABASE_URL described in the test guard. No hosted writes,
commit, push or deployment. Next: the separately planned audit-review and rollout
increment; this milestone does not claim additional ERP record scopes are done.


## Phase 3 - protected audit review implemented locally (2026-10-04)

This completes the audit-review portion of access-control Stage 4; hosted rollout
remains pending. Reports > Audit logs now provides All permitted / Business /
Security event filters, exact actor and record IDs, request ID, entity type,
validated UTC date bounds and search. Standard server pagination and shared
read-only panels remain in use. View shows actor, target, timestamp, request ID
and a field-by-field Before/After comparison. Recorded snapshots are expandable.
Partial audit patches do not imply that omitted fields were deleted.

The list selects summaries only. A separate detail GET repeats current access
checks and returns recursively redacted credential fields, leaving stored audit
rows unchanged. Reload/focus clears previous details while rechecking access;
denied requests cannot fall back to the old snapshot. Neither endpoint mutates
business data. Current actor permissions, module flags, count and rows use one
repeatable-read database transaction for a consistent authorization snapshot.

Tenant administrators can review security changes, including access roles,
assignments, team-manager designations and module allowances/activation. Managers
require Audit reports Read plus the underlying operational resource Read and
module activation. They receive only the previously supported operational event
families. Generic CRM/security/unknown audit snapshots remain excluded for
managers regardless of CRM record scope; the existing scoped CRM record timelines
remain available. Disabled modules hide domain audit payloads from administrators
too, while security changes remain reviewable. Historical saved payment schedules
retain the established Sales Documents contract.

Migration 20261004120000_audit_review_indexes adds tenant/date, tenant/actor/date
and tenant/entity/record/date indexes without rewriting rows or changing RLS.
Only the disposable local database received it. Pending local deployment order:
20261003090000_inventory_module, 20261003100000_services_module,
20261004090000_appointments_module, 20261004100000_workforce_modules,
20261004110000_crm_record_scopes, 20261004120000_audit_review_indexes.
Verify hosted migration history before applying; earlier existing migrations may
also be pending. Do not deploy the record-scope queries before their columns exist.

Validation: 19 audit/core API, migration and formatting checks plus 33 appointment,
workforce, role and CRM-scope regressions passed. Five intercepted browser tests
passed, with the two audit cases rerun after fixing screenshot animation timing.
Desktop/mobile audit screenshots inspected. A 10,000-event service list uses six
SQL statements for five summaries and does not select snapshot columns; EXPLAIN
confirms the record-history index. Production build/TypeScript, targeted ESLint
and whitespace checks passed. The local database was stopped after verification.
Run npm.cmd run test:audit:integration against the guarded disposable database.
No commit, push, deployment or hosted data changes were made.

Next: deployment-readiness review of the accumulated local changes and pending
migrations, followed by hosted verification only when deployment is requested.


## Local deployment-readiness review (2026-10-04)

Phase 3 local release checks completed. See ERP_STANDARDIZATION.md, Phase 3
deployment-readiness review, for migration order, validation evidence, existing
warning/skip limits and the deployment procedure. All 96 migrations were rehearsed
on a fresh local database, including the six pending migrations over populated
fixtures; build and 112 local UI tests passed. Nothing was committed, pushed or
deployed. Hosted migration state and end-to-end verification remain pending.


## Phase 3 commit checkpoint (2026-10-04)

The reviewed ERP interface/access changes and six migrations are consolidated for
the user-authorized local commit. Validation evidence and deployment order are in
ERP_STANDARDIZATION.md. Nothing is pushed or deployed at this checkpoint.

## Phase 4 - real local access verification (2026-10-04)

Ten real browser/API access scenarios passed against the production Next build
and disposable PostgreSQL using the non-bypass runtime role. Coverage includes
platform/tenant module controls, dependencies, CRM manager/team scopes, staff
ceilings, live permission revocation, concurrent edits, tenant isolation and
redacted audit detail. A suspended-account redirect loop was fixed and verified,
including recovery to a usable sign-in form and wrong-tenant session clearing.

Audit review and this local verification are complete; hosted rollout and broader
business-workflow verification remain pending. No push/deploy or hosted writes.
See ERP_STANDARDIZATION.md and BROWSER_TESTING.md for evidence and rerun steps.
## Phase 4 - local sales and ERP workflows (2026-10-04)

All 19 real local browser/API scenarios passed (ten access, five sales, four ERP).
Sales covers project-linked enquiry conversion, site visits and follow-ups,
quotation/payment schedule revisions and PDF, won close and spam filtering.
ERP covers services/shifts, purchase receipts, booking stock changes and rollback,
cancellation, invoice PDF and leave approval affecting availability. A booking
PATCH bug that cleared omitted products/coupons was fixed without schema changes.
The production build and 20 booking/inventory integration checks also passed.
See ERP_STANDARDIZATION.md for details and limitations. Next local cleanup:
tenant-consistent Leaves date/time display. Hosted rollout remains pending;
no push, deployment or hosted writes.
## Phase 4 - Leaves timezone verification (2026-10-04)

Leaves display now uses tenant date/time settings and shared neutral helpers also
used by CRM history. Date-only leave records do not shift in western browser
zones. Appointment conflict rescheduling converts tenant wall time to UTC and
validates daylight-saving ambiguity; preview, persisted time and audit timezone
agree. No new migration. Build, targeted lint, six date tests, 17 existing
appointment/workforce integration checks and five focused real ERP scenarios pass.
Together with the access/sales results, all 20 local scenarios are verified across
runs. See ERP_STANDARDIZATION.md for evidence and limitations. Local release review
is next; nothing is pushed/deployed and hosted verification remains pending.
## Phase 4 - release readiness checkpoint (2026-10-04)

Local implementation/verification is consolidated for commit. See
[RELEASE_READINESS.md](RELEASE_READINESS.md) for the current release scope,
verification evidence, remaining hosted checks, migration order and recovery.
Nine local read-only deployment checks passed again; lint has zero errors and
four existing warnings. No new schema change or hosted operation. Keep push and
deployment on hold under the user's instruction; migrate the target before a
push that may trigger automatic deployment.
