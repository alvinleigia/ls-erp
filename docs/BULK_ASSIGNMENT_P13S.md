# Bulk assignment — P13S

Enquiries and the opportunity List view support selecting specific records,
choosing one staff member, reviewing the count and confirming reassignment.
Checkbox columns are absent by default. Use **Actions > Assign records** to
enter selection mode. The shared selection bar replaces the normal search,
filter, export and Actions toolbar, showing the page-scoped count, **Assign
selected** and one visible **Cancel** button. Cancel removes the checkbox column
and restores the normal toolbar without writing any records. Cancelling the review
dialog keeps the current selection so staff can adjust it without restarting. Finishing assignment exits selection mode.
Selection is limited to the current page (with a 100-record safety cap) and
clears and exits selection mode when changing pages, page size, search/filters
or refreshing. Switching between Kanban and List also exits selection mode.
The toolbar states the page scope; confirmation lists the selected records and target staff.
No implicit “all matching” write is performed. The list keeps its existing
pagination after completion. Old rows cannot be selected while a new page loads.

## Shared contracts

- `components/erp/bulk-assignment.tsx` owns the Actions entry, contextual toolbar,
  selection checkboxes, confirmation dialog, progress and per-record results. Resource adapters supply the endpoint,
  staff selector and explanation. No industry-specific model is imported.
- `platform/assignments` validates explicit IDs, optimistic versions and a staff
  ID; requests contain at most 20 distinct records. Each adapter reauthorizes and
  commits one record atomically. Expected access/conflict errors skip that row;
  an unexpected failure stops processing and reports remaining rows as unprocessed.
- New modules must supply their own current scopes, target eligibility, native
  boundaries, side effects and mandatory audit. A shared UI is not an access grant.

## CRM behavior

Both Edit and Assign permissions and both corresponding record scopes are
required, together with readable source records. Every transaction loads current
profiles, module flags and membership. Target staff must be active and permitted
by the existing staff directory policy, existing sales team and native office
checks. The chosen staff member does not change a record's sales team or office.

The assignment endpoints update only salesperson, version and update timestamp.
They preserve customer, partner, project, stage, status, custom fields and saved
commercial facts. An already assigned record is a no-op, including a retry after
a lost response. A different owner with a stale version is skipped.

Enquiry assignment reuses the same handoff policy as individual editing. Only
open activities with inherited ownership move; restricted or inaccessible
inherited work blocks that record's reassignment. The native trigger performs
the transfer, and history is recorded in the same transaction. Completed work
and independently assigned activities retain their staff. Linked opportunities
retain their owner and must be selected separately when reassignment is intended.

Opportunity assignment preserves its enquiry and activity owners. Existing
quotation/order/collection access continues to derive from the opportunity
under the current access policies; immutable commercial evidence is unchanged.

Every changed record has its own timeline and strict before/after audit entry.
Failed transactions leave neither changed ownership nor a successful history
entry. No new permission, migration or existing-data backfill is required.

## Verification

After a fresh local build, `npm.cmd run test:bulk-assignment` creates an isolated local PostgreSQL database,
runs the shared contract and native runtime-role integration checks, then runs
the desktop/mobile browser flow. Hosted tenant data and credentials are not used.
The browser flow covers both lists, cancellation, page/page-size selection resets,
record review, filter resets, stale records, bounded batches and permission denial.

Local verification passed 13 shared/runtime-role checks, the desktop/mobile
browser flow and the broader 26-check CRM/access regression run (which includes
the four shared assignment tests). TypeScript, targeted lint and the optimized
build passed. Screenshots were reviewed and disposable test databases removed.
Hosted rollout is verified separately against the released commit and aliases;
these automated checks do not modify hosted business records.

### On-demand selection verification (2026-12-04)

The updated desktop/mobile browser flow passed against a fresh optimized build,
including hidden columns, both cancel controls, disabled empty assignment,
page/page-size/search/refresh/view resets, review cancellation, stale rows,
20-record batching and staff permission denial. The 13 shared/runtime checks,
TypeScript and targeted lint passed. Desktop and mobile screenshots were inspected,
including the mobile Actions dropdown and resolved table after cancellation.
Disposable databases were removed. No migration, hosted write or deployment.

### Contextual selection toolbar (2026-12-05)

Enquiries and Opportunities replace their normal table controls with a single
shared selection bar. There is no cancellation entry hidden in Actions and no
second toolbar beneath the original one. Cancelling review retains selection;
cancelling selection restores browsing. Keyboard focus follows the surviving
control on entry, cancellation and review close. Pagination/page-size/navigation
still clear page-bound selections. Browsing controls and opportunity view switches
return after cancellation; selection is not persisted across reloads. Assignment
endpoints, authorization, batching, conflicts and audit remain unchanged.

The direct optimized build (including TypeScript), targeted lint and all 13
assignment contract/runtime-role checks passed. The isolated desktop/mobile
browser flow passed against that build, including restored keyboard focus,
review cancellation, hidden browsing controls, both lists, page/page-size/reload
resets, stale-row results, 20-record batching and denied staff access. Desktop
and mobile selection screenshots were inspected. Test data used a disposable
local PostgreSQL database; no hosted records were changed. Production rollout
is verified separately against the released commit and live alias.
