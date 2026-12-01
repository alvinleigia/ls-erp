# Dashboard links and list state (P13S)

Dashboard metric links open the owning module's normal list. The URL carries a
typed `dataset` selection; the shared banner explains it and offers **Clear
dashboard selection**. Ordinary list search/filters narrow that selection.

| Widget | Destination |
| --- | --- |
| New / converted enquiries | Enquiries |
| Open / won / lost opportunities | Opportunities, List, all pipelines |
| Open / overdue / completed activities and completed calls | Activities |
| Quotations created / quotations with plans | Quotations |
| Upcoming / undated instalments | Quotations, with one row per instalment |

An instalment row opens its source quotation. It is a planned amount, not a
payment, receivable or balance. Current quotation revisions remain authoritative;
currencies remain separate. Existing individual-record links are unchanged.

## Filter and navigation behavior

- Fresh sidebar and widget navigation do not restore another visit's filters.
- Explicit Back and save-return to the owning list preserve its search, filters,
  sort, page and widget selection. Reload preserves URL state too.
- Query-bearing navigation is explicit and is never merged with remembered state.
- Return locations are bounded, allowlisted, per user and pathname. They are not
  global cross-module filter defaults or named saved views.
- Clearing the widget selection remounts the normal list with its normal defaults.
- Widget-defining activity status/call-type controls are fixed while the selection
  is active. Search, assignment, sorting and other applicable filters still work.
- A selected pipeline can narrow opportunity results. All-pipeline List mode
  displays each record's stage; edit that record or select its pipeline for stage
  changes. Existing Kanban behavior remains unchanged.

## Implementation and access

`platform/reporting/record-dataset.ts` owns the bounded, strict selection contract
and URL builder. `components/erp/record-dataset.tsx` supplies the shared display
and clear action. CRM resource adapters intersect native list scopes with the
widget predicates. Quotation/instalment listing reuses the canonical document
dashboard SQL sets and applies search/count/pagination in SQL.

Selections contain metric/date/attribution conditions, never SQL, tenant IDs,
record IDs or pre-authorized result caches. Every request rechecks current
permissions, module flags, native office/RLS, record scopes and Restricted
visibility. Missing source Read does not expose private linked source data.
No migration, production permission change or client-data repair is required.

The previous `/dashboard/sales-records` page redirects dated links to their native
list. Its separate basic preview table has been removed. The existing reporting
API remains available to current integrations and reconciliation checks.

## Verification

Use `npm.cmd run test:dashboard-navigation` after `npm.cmd run build`. The standard
runner creates a disposable local database and runs dataset, current dashboard,
CRM/access and real-browser tests. It never loads hosted credentials or seeds a
hosted database.

Targeted runtime-role checks reconcile all metric sets, paging and exact record
identities, including partner attribution, current plans, contact-only work,
malformed selections, permission loss, module gates, Restricted records and office
removal. Browser coverage includes fresh navigation, normal search, page-return,
reload, multiple pipelines, instalment rows, mobile layout and bulk-assignment
regression. Evidence is under `test-results/local-access` (ignored).

Local verification on 2026-12-02 passed 36 targeted server/contract checks, five
real-browser flows and six isolated shared-navigation browser regressions. The
latter cover save-return, browser history, tenant/user separation, blocked
storage, successful/error page bounds and restored Service/Inventory/Leave/Shift
pagination. TypeScript, targeted lint and the optimized build passed. Updated
desktop/mobile screenshots were reviewed and the disposable database removed.
No hosted tenant business data was written. Release verification is separate.

The initial broad `dashboard.integration.test.cjs` probe exposed two older fixture
assumptions (pre-office enquiry inserts and independent Inventory activation).
Those unrelated historical fixtures are not changed by this UI/navigation work;
the current runtime-role dashboard fixture above is the targeted regression suite.
