# P13S payment demands

Payment demand is an industry-neutral receivables document, registered through
the existing company template editor and sales-order document lifecycle. The
starter is disabled. No company template is published automatically, no payment
is recorded, and no message is sent. Each company's reviewed template is
published explicitly through the same company document settings API. Synthetic
previews use example records; they do not create orders, payments or demands.

## Source and calculation

- Use a confirmed sales order, its accepted customers/correspondence, issuing
  company, commercial context and saved bank instructions.
- Open receivables and review due dates and any milestone conditions first.
  Preparation requests only positive unpaid amounts whose recorded due date is
  on or before the business-local preparation date. Paid, future and undated
  lines do not increase the amount requested.
- The full balance is shown separately: confirmed receivables, posted payments,
  total outstanding, requested dues, future dues and undated outstanding. Known
  extra charges already opened/confirmed in receivables follow the same rules;
  unresolved charges are not estimated. Reversed payments do not count as paid.
- Amounts use decimal arithmetic and the accepted currency/format. No percentage,
  rate, interest, late fee or financial posting is introduced by this document.
- Empty, unopened, fully settled and future/undated-only accounts cannot generate
  a new demand. Existing archives remain downloadable with current access.

## Editing and industry addons

The default uses existing charcoal/orange styles, grey customer/reference panels,
a highlighted amount, banded repeated rows, two summary tables, bank details and
signing space. Content, fields, layout and style use the same bounded editor as
quotation/receipt templates. Essential financial sections/notices cannot be
removed. Long rows or many dues paginate naturally; the ordinary sample fits one
page. Digital and configured preprinted-letterhead copies use existing controls.
Heading underlines are disabled in the starter. Built-in heading spacing supplies
the gaps around editable and generated headings without empty spacer paragraphs.

Real Estate supplies only saved project/unit facts through the accepted-order
details adapter also used by receipts. Generic orders work without property
records or the Real Estate module. Multiple units remain repeated rows; scalar
property tags do not guess a single value for a multi-unit order.

## Access and issuance

Existing order-document permissions and both financial read scopes are required,
with sales-order/receivable module gates and native office/tenant/RLS boundaries.
Archived downloads check current authorization without recalculating balances.
Source reads occur under the existing order lock. A payment, reversal, confirmed
charge or midnight/date change invalidates the prepared fingerprint; reprepare
before issuance. Issued bytes, versioned replacement reasons, audit events and
idempotent request keys use the normal shared document service and storage.
The receipt/quotation flow and previous archives are unchanged. No migration is
required. This is not a tax invoice and does not collect money or automatically
send reminders.

## Verification

Run `node --require ./tests/register.cjs --test tests/payment-demand.test.cjs
tests/receipt-details.test.cjs tests/document-layout.test.cjs
tests/document-pdf.test.cjs` for calculation, layout, continuation and PDF checks.
`node scripts/test-sales-orders.cjs --documents` runs the disposable local
database suite, including demand publication gates, scoped access, partial
payment/stale-preview rejection, settlement, immutable archive and retry tests.
Never use live customer records for fixtures.

Publish/deploy only after review and authorization. Client review of the sample
is separate from production template publication and from issuing any demand.

The release checks cover disposable-database/document regression, decimal balance
calculations, stale previews after payment, access restrictions, immutable
archives and PDF pagination. Render and inspect the one-page sample before
publishing a company version. Existing issued documents keep their archived bytes.

Release verification (2026-12-05): 213 disposable-database/document checks and 93
focused calculation/layout/PDF checks passed. Targeted ESLint and the production
build passed. The one-page Ewissen preview was rendered and visually checked,
including the disabled heading underlines and retained signing space.
