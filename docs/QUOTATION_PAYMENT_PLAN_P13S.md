# Quotation and payment-plan presentation - P13S

## Reference and current company configuration

The user supplied `ewissen-current-crm/quotation/quotation.pdf`: a one-page price
and payment-plan sheet, rather than an invoice or a payment receipt. It contains
project/developer identity, plot number and area, area rate, agreed price,
discount/PLC, additional charges with conditions, instalments, a registration QR
and bank instructions. Its fixed sample amounts are not approved ERP inputs.

A read-only check on 2026-12-02 found no published Quotation design for Ewissen
Infrastructure (version 0). The default company preview was three pages. One
existing quotation was read to check real correspondence, six charges, six
instalments and accepted property evidence. No quotation, permission, company
setting or template was written during the comparison.

## Implementation

- The existing shared editor remains the only editor/renderer. Client-specific
  wording, columns, typography, headings and page breaks live in template data.
  The prepared Ewissen draft is a private output, not a tenant-specific renderer
  or a default applied to other companies.
- `Saved item specifications` is an optional repeating quotation section. The
  catalogue addon normalises its accepted evidence into bounded label/value rows
  when saving a new revision. Real Estate supplies plot/apartment number, unit
  code, property type, area and floor. Generic quotations need no property addon.
- A separate accepted physical measure per catalogue item supports an
  informational equivalent rate (line base amount divided by saved measure times
  commercial quantity). It uses integer arithmetic and up to four decimal places,
  marks rounded results Approx. and positive rates below precision with < rather
  than zero, follows the quotation's currency formatting and
  never replaces its commercial quantity, price, PLC or consideration. A unique
  plot remains quantity 1. A changed price in a new revision recomputes the display
  rate from that revision, rather than retaining a stale derived value.
- Retained catalogue references derive missing display metadata from their own
  saved evidence. No live property lookup, catalogue refresh, data migration or
  financial backfill is needed. The addon checks the evidence tenant/item binding.
  Previously saved detail/measure values remain frozen. Rendering only considers
  item IDs/versions linked to that revision's lines.
- Pricing-summary fields can replace the totals section only if every amount
  and the pending-charge notice remain in the layout. This enables compact
  columns without hiding unknown extras or presenting a partial total as final.
- PDF style > Tables and footer adds bounded table-row padding (4-16 pt).
  Undefined preserves the existing renderer's exact default geometry. The text
  baseline moves with explicit padding so tight rows do not collide with rules.

## Proposed Ewissen draft

The latest visual reference is `ewissen-current-crm/quotation/design.pdf`.
The draft adopts its charcoal headings, white-on-dark table headings,
alternating grey rows, pale information cards and restrained orange accents.
The customer remains on the left and developer/property facts on the right.
The title is right-aligned beside the logo, with reference/date beneath it.
Pricing, charges, summary, instalments, bank/registration and terms have clear
separation. A split sign-off places the company and signatory at opposite sides.

The user's latest reference supersedes the earlier single-summary preference:
Additional charges precede two side-by-side Summary/Amount tables. Rows are
partitioned dynamically, retaining every source row even for an odd or large
row count. Only the final source total is highlighted; unknown extras remain
explicit outside the split tables.
The synthetic sample is two pages. Longer accepted customer addresses, terms,
commercial lines and charges may require additional pages; no row is discarded
or forced into a fixed two-page form. Table headers repeat automatically and
footers stay protected. The continuation heading/reference and preview banner
repeat automatically. This editable draft starts the payment schedule on a new
page; longer preceding tables can span more pages before that break.

Main headings use H2, with explicit paragraph gaps before pricing, charges,
payment/bank instructions and terms. The tables retain compact row spacing.
These are normal editable template paragraphs, not new renderer overrides.

PDF style > Branding now offers Heading position: Below logo or Right of logo.
The optional beside-logo header keeps the logo left and renders the leading
editor title with its existing heading size and formatting in the remaining
width. Long titles wrap; the reference and following content start below both.
Absent settings and missing logos retain the stacked header. Templates reserving
preprinted letterhead space also keep their existing stacked geometry, so the
title remains in the printable body and is not removed with the branding layer.
This is shared presentation data; it does not modify archived documents.

The new reference appearance is opt-in: Charcoal and orange, Dark header and
alternating rows, heading accent lines, preview-only draft banner, reference/date
under the heading, repeated continuation heading/reference, and split sign-off.
Ordinary column rows can enable Panel background; noncompact sections can enable
Highlight final table row. The editor stores these bounded choices with the
template. Existing defaults and already issued PDF bytes remain unchanged.
Panel backgrounds are vector streams behind selectable body text, without
rasterizing pages, introducing a second rendering pass or using private PDFPage
drawing methods. They survive the existing print-on-letterhead conversion.

Compact repeating sections can also select Labels above values. Each accepted
two-cell row becomes a label and value pair; normal template columns arrange
those sections side by side. Labels retain their own bold choice while values
remain regular. The same source rows and pagination rules are used, without
inventing industry-specific fields or changing prices and dates.
Column widths offer equal, wider first or wider last presets, without nested
grids or absolute positioning; existing rows retain equal widths by default.
The latest Ewissen draft uses compact muted labels and right-aligned values
inside the right information panel, and 6 pt table padding elsewhere. Supplier
identity is copied from the accepted quotation's supplier, never the live company
directory. Bank details remain a Detail/Value table beside the rounded
registration/QR panel. The instalment total follows the table in an accent bar.
The draft does not use wider-column or labels-above-value settings.

Section display now supports Labels left, values right; Section panel background;
Split table into two columns; Accent square separators; and Highlight section
total. These are opt-in, reusable presentation attributes. Split tables cannot be
nested in other column rows. Separator parts and highlighted section totals are
typed provider metadata: they must match the accepted plain cell/paragraph
exactly before presentation changes are applied. Literal user text is not split
on guessed punctuation. The square glyphs are vector accents with font-measured
spacing and natural wrapping. Preview banners are also rounded vector panels.
The preview banner leaves an 8 pt visible gap above information cards. Accepted
date rows form their own group in aligned facts, separated by a fine horizontal
rule before supplier/project facts. Group boundaries use provider metadata and
the number of populated date fields, so blank dates do not move the divider onto
an unrelated row. Existing ordinary table layouts ignore this presentation hint.

The reference's registration QR is supported by the existing Registration
section when an approved reference/link is supplied on the quotation. Blank
source values do not invent a registration identity. A duty/registration subtotal
is supplied by the existing charge groups when those charges share a group.
PLC uses existing item/document charges and its actual Included/Extra treatment.

The revised reference-based sample includes the decoded project registration QR
and its printed MahaRERA reference. Its destination is checked by decoding the
rendered PDF again. Generic company-template samples use a clearly labelled
`https://example.test/registration` QR so its position is visible during editing.
Real quotation defaults remain empty: a project-specific registration link must
be supplied rather than hardcoding one project's QR into a company-wide template.

The source calls stamp duty 5% and registration 1%, while some of its displayed
amounts do not reconcile to those percentages. The inspected live quotation
labels registration 5% and stamp duties 1%, the reverse of the reference. These
are separate commercial-data review items; the redesign does not correct,
approve or copy those rates/amounts.

## Release and application

No production publication or deployment is part of this local design review.
The private draft JSON is version-bound to company Quotation version 0; refresh
and compare before publication if anyone has subsequently saved a template.
Publish through the existing tenant-admin service after releasing the shared
changes and reviewing the sample. New quotations inherit the publication.
Existing quotations require an explicit Load company design and a new saved
revision; their financial inputs remain unchanged. Issued PDF archives are never
restyled or overwritten. Other company designs are unaffected.

## Verification

`npm.cmd run test:quotation-layout` includes the new presentation tests alongside
quotation rendering, publication, financial preservation, immutable issuance and
order-document integration checks. The isolated fixture uses a local disposable
PostgreSQL database. `tests/browser/document-templates.spec.ts` covers insertion
and publication of item sections, pending-charge tags and table padding using
only mocked APIs. Reference, synthetic and private real-quotation previews are
rendered locally and inspected; generated files and client data stay out of Git.

Before the latest design-reference styling, the optimized build, targeted lint
and isolated quotation/order suite passed (78 checks). Four browser component
flows covered section/field insertion and publishing, table padding, existing
spacing and branding/printing; their desktop/mobile screenshots were inspected.
The disposable ERP test database was removed.

The latest focused pure suite passes 62 checks, including multi-page columns with
100/140 rows, repeated heading/reference/banner coordinates, preservation of every
row, white bold table headings, highlighted totals, split signing area, unchanged
financial facts, and identical panel streams in digital/letterhead copies.
The added checks cover muted/right-aligned cards, 1/6/121-row split tables,
precise total preservation and structured separators. The browser flow covers
all five section controls through preview, publication and reload using mocked
APIs only. Continuation identity is also retained when a long branded company contact wraps
onto another page. The rendered reference-based sample QR was decoded and matched
the reference. Both synthetic sample pages and the editor screenshot were visually
inspected. The new browser flow passed, as did TypeScript and targeted lint.
The default Turbopack build could not fetch Google Fonts; the alternate optimized
webpack build passed without running the migration/deployment wrapper.
Production remains unchanged.
