# ERP shared UI audit

Local work on the staging branch, 13 December 2026. The review covered TSX in
`app`, `components`, `application`, `modules` and `platform`. Counts below are
source locations. One shared location can serve multiple routes.

| Area | Finding | Shared implementation |
| --- | --- | --- |
| Panels | Card, Surface, Section and list frames repeated border, radius and elevation styles. | `.erp-card` in `app/globals.css` sets the frame. Each component retains its layout, spacing and landmark semantics. |
| KPIs | Dashboard widgets, operations, sales, calls, activities, coupons and import counts had separate layouts. | `components/erp/metric-card.tsx` provides a slim inset rule, light tint, tabular numbers and optional icon and hint. Use `MetricCard` for static or value-linked cards. Whole-card links and buttons use `metricCardClass` and `MetricContent` to retain their native interactions. |
| Tables | The DataTable primitive and 32 native table declarations used different headings and cell padding. | All 33 declarations use `.erp-table`. Keep DataTable for paged lists. Native summaries retain numeric alignment, scope, captions, empty states and horizontal scroll containers. The roster keeps its grid and compact cells. |
| Charts | Three Recharts consumers defined separate colour lists, axes, tooltips and motion. | `components/erp/chart-theme.ts` and the light/dark chart variables provide shared settings. Marks render immediately. Appointment slices use status codes, and legend colours match their slices regardless of order. Sales reports retain their numeric alternatives. |
| Forms | Text fields, text areas and native dropdowns repeated styling. Searchable and fixed-choice triggers differed. | Use FormField, Input, Textarea and existing selectors. Native form selects and text controls share `.erp-field`. Error borders and help stay with the original fields. Document editor toolbar selects keep their compact format. Hidden validation controls, focus targets, names and option values stay in place. |
| Icons | Repeated action icons had separate dimensions and repeated accessibility attributes. | Automatic button icons, including loading, use decorative 16 px Lucide icons. Section and KPI icons share `IconTile`. Keep accessible names on icon-only buttons. |
| Status | Different lists used raw text, neutral tags and mismatched colours for the same state. | `components/erp/status-badge.tsx` maps known codes to tones. Lists, record summaries, import results, verification, bookings and sales orders supply their own visible labels. Preserve the visibility checks before choosing a status. |

## Colour and scope

Blue indicates information, cyan signifies contacted or confirmed, teal
indicates success, amber indicates work in progress or attention and rose
indicates adverse outcomes. Violet distinguishes secondary categories such
as qualified and no-show. Neutral covers inactive and unknown statuses. Text remains visible in every badge.
KPI accent choices are decorative and fixed per metric. They do not compare
values with targets or infer trends. The CRM enquiry status CLOSED is displayed
as Lost by that module. Other records can use CLOSED differently.

Keep tenant labels, company artwork, configurable pipeline colours, document
designs, archived PDFs, calendar geometry and custom editor content separate
from this palette. The shared controls accept authorized values and callbacks.
No migrations, API contract changes, deployment or data preparation are needed
to run the isolated UI tests.

## Visual review

- Protected pages use a cool neutral background to distinguish the workspace
  from its panels. Section icons and selected tabs use a blue tint. Sidebars,
  tenant logos and document artwork retain their original styling.
- Dashboard KPI cards use a responsive grid. At 375 pixels the operations
  example shows four metrics in two rows. The mobile appointment table keeps
  all six fields in labelled pairs. The top-services summary drops the fixed
  minimum width, with local scrolling available for unusually long values.
- The shared doughnut frame displays the existing total. Every status in the
  appointment response has a matching legend entry, including the sixth entry
  previously omitted. Sales legends retain the numbers and percentages.
  Single-day booking bars have a maximum width and long periods omit point
  markers to reduce clutter.
- The offline comparison uses screenshots from an isolated copy of
  `d8c0eb9` and the updated workspace with identical synthetic data. The
  preview host stands in for the authenticated shell. Check the real
  navigation, tenant branding and full calendar separately on staging.

## Verification

- Run `npm.cmd run test:crm` and `node_modules\.bin\tsc.cmd --noEmit`.
- Run `node_modules\.bin\playwright.cmd test --config playwright.erp-ui.config.ts`
  for the combined regression suite. It covers access roles, list navigation,
  denied views, CRM records, chart geometry and colours, desktop/mobile
  accents, KPI drill-down by keyboard, inventory fields and status labels.
- The preview server binds to loopback and uses intercepted data. Review
  desktop and mobile screenshots under `test-results/erp-ui`.
- Before release, obtain explicit approval to deploy to staging. Verify the
  approved revision on an isolated staging tenant with saved-session checks,
  both themes, role-limited views, dashboard drill-down, native pagination,
  unsaved forms and calendar rendering. Keep production and Ewissen outside
  the test targets. Production requires separate approval.

## Local and staging findings

TypeScript, the 62 CRM unit checks and the whitespace check passed. ESLint
reported the existing dependency warning in the tenant settings memo. Only
native select styling changed there. Desktop and mobile screenshots were
reviewed for KPIs, charts, tables, dialogs and fields.

Some browser fixtures predated the current access-rule payload, member flags,
custom-field scope options, coupon tabs and quotation preview wording. The
tests now use the current fixtures and selectors. The sales-order assertion
targets the Customers panel explicitly because it contains nested address tabs.

## Regression follow-up

Both failures reproduced on the original revision `d8c0eb9` with intercepted
data on a separate loopback port.

- **Document change detection (application).** The editor serialises a missing
  section alignment as `textAlign: null`. The comparison now ignores that
  default. Explicit left, centre and right settings still count as edits.
  The original browser check covers review invalidation and restoring the
  published version without a write. Stored content, publication rules and
  PDF generation are unchanged.
- **Leave definition access (test fixture).** The old mock returned
  `permissions: null` for staff. The [access contract](ACCESS_STANDARDIZATION_R9.md)
  requires an array derived from profile grants and the user's record rules.
  The browser fixture now uses the same migrated rules as the local API tests
  and calls `assignedPermissions`. The list, detail and new-definition screens
  must deny access without fetching leave data. A separate case gives staff
  read access only and checks that creation and deletion remain unavailable.
  The API test compares the module response and direct endpoint access before,
  during and after delegated read. Runtime permissions are unchanged.

### Local regression evidence

The final visual pass ran all 196 browser tests across 20 specs in one run
with no failures or skips. All 62 CRM checks and 77 focused unit checks passed
again. The screenshot gallery at `tmp/erp-ui-preview.html` contains 15
offline views, checked at desktop and mobile widths. The local appointments
fixture showed the calendar fallback, so live calendar rendering is pending.

The earlier document and workforce run passed all 127 checks. It used the
disposable Docker harness from
`scripts/test-sales-orders.cjs` with the document editor selection plus
`workforce-access.integration`. TypeScript, targeted ESLint and whitespace
checks passed. The unchanged editor browser scenario passed three additional
runs. The four restricted and delegated staff browser checks also passed
independently.

To repeat the affected checks locally, run the following commands in sequence.
The two Playwright commands start the loopback preview with intercepted
data. The final two commands use disposable Docker databases.

```powershell
node --require ./tests/register.cjs --test tests/document-formatting.test.cjs
node_modules\.bin\playwright.cmd test --config playwright.organized-ui.config.ts document-templates.spec.ts
node_modules\.bin\playwright.cmd test --config playwright.project-ui.config.ts workforce-access.spec.ts leaves-shifts-ui.spec.ts
npm.cmd run test:document-editor
npm.cmd run test:availability-boundary
```

### Staging gate

The existing staging origin returned HTTP 500 for `/auth/signin` and
`/dashboard` on 13 December 2026. Staging sign-in logs and a separate
read-only staging connection attempt both reported `ENOTFOUND`. The
registered staging database must be reachable before verification.

On an approved staging build, use an isolated QA tenant. Confirm a restricted
staff session receives an array without `leaveDefinitions.read`, cannot open
the list, detail or creation page and receives HTTP 403 on direct list and
detail reads. Check that personal leave requests remain available. With a
delegated read-only session, verify that definitions open without creation
or deletion controls. In a published QA template, edit wording, mark it
reviewed, edit again and revert. Verify review clears on the second edit,
the existing published version returns on revert and no publication occurs.

The modified build has not been deployed or verified on staging. Production
and Ewissen remain outside the test scope.
