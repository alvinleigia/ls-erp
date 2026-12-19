# Base Conventions

## Receipt presentation (P13S)

- Keep focused payment tables opt-in and leave original receipt starters intact.
  Provider-owned `providedFields` can satisfy field requirements only for registered
  fields and accepted source blocks. Amounts, balances and notices remain required.
- Amount words use canonical decimal strings and currency, never floating-point
  conversion or new ledger calculations. Keep unsupported precision explicit;
  archived documents retain their original bytes. See `RECEIPT_TABLE_P13S.md`.

## Payment demands (P13S)

- Demand documents use confirmed receivables and business-local dates, with
  decimal unpaid amounts. Keep requested current dues separate from future,
  undated and total outstanding balances; never estimate unconfirmed extras.
- Reuse order-document access, archive, fingerprint and audit controls. Property
  facts remain an application-composed accepted-order addon. Starter templates
  are disabled; publication, issuance and delivery are separate explicit steps.
  See `PAYMENT_DEMAND_P13S.md`.

## Quotation design scopes (P13S)

- Shared document settings accept registered scope adapters; native addon tables
  retain foreign keys and source ownership. Real Estate resolves the nearest
  enabled latest ancestor design within the opportunity's issuing company.
- Bind explicit quotation design refreshes to both scope identity and version.
  Normal edits retain frozen revision designs and issued PDF archives.
  Publication never grants project access or changes commercial terms.
  See `PROJECT_QUOTATION_DESIGNS_P13S.md`.

## Quotation item presentation (P13S)

- Catalogue addons normalise bounded document details and physical measures from
  accepted evidence into each new quotation revision. Retained references use
  their saved evidence; rendering never queries live catalogue/property data.
  Keep Real Estate field names and evidence validation inside that addon.
- Equivalent rates are informational: derive them from the saved line base amount
  and accepted measure using integer arithmetic; label rounded values Approx.
  Never turn a unique-unit quantity of 1 into an area-based commercial quantity.
- Replacing a pricing-summary section requires every registered amount field and
  the pending-charge notice. Template formatting cannot suppress unknown extras.
- Explicit table padding adjusts row geometry and text baselines together;
  absent padding preserves existing geometry. See `QUOTATION_PAYMENT_PLAN_P13S.md`.
- Reference-driven appearance uses opt-in shared style/layout data: vector panel
  backgrounds, banded table headers/rows, final-row emphasis, accent rules and
  split sign-off. Preserve every repeating source row and pending-charge notice.
  Continuation headings use full-page coordinates even when columns create pages;
  account for their height before splitting tables. Preview banners never enter
  issued documents. Digital/letterhead copies retain identical body/background
  geometry; absent new options retain old defaults and archived bytes.

## Daily call reporting (P13S)

- Reuse the shared call outcome registry for completion validation, counters and
  native list filters. Answered includes Connected and Not interested; keep No
  answer, other outcomes, distinct contacts and saved next steps distinct.
- Derive counters from the canonical scoped completed-call set and business-local
  completion dates. Count attempts, not scheduled retries; preserve assignment
  credit, current permissions, office/RLS and source-team semantics.
- Route count links to the existing Activities list with explicit conditions.
  Personal reporting needs Activities/Reports Read, without sales-source Read.
  See `CALL_REPORT_P13S.md`.

## Dashboard list navigation (P13S)

- Use `platform/reporting/record-dataset` to route metrics to native module lists
  with a strict typed selection. Reuse the shared selection banner and existing
  list controls; preserve metric date/attribution meaning and current access.
- Treat fresh navigation as explicit. Restore per-path list state only for Back
  and save-return; do not merge remembered filters into a widget's URL.
- Reconcile widget counts and record identities against the native paged list.
  Instalment metrics need instalment rows, not one row per parent quotation.
  See `DASHBOARD_LIST_NAVIGATION_P13S.md`.

## Bulk record assignment (P13S)

- Reuse `platform/assignments` and `components/erp/bulk-assignment.tsx`; modules
  supply scoped adapters. Accept explicit IDs and versions in bounded batches,
  retain current team/office, and reauthorize each atomic audited reassignment.
- Keep bulk-assignment checkbox columns absent until **Actions > Assign records**
  is selected. Reuse `AssignmentActions` and `BulkAssignment` with its normal
  toolbar slot: selection replaces browsing controls with one count/action/Cancel
  bar, never a duplicate cancel menu. Exit selection mode on cancellation,
  completion, page/filter/refresh or list/board changes. Do not persist selection mode.
- Bind selection to the current page and page size as well as filters/refresh.
  Clear on navigation; review the selected records and target before confirming.
- Keep row conflicts distinct from unexpected failures: skip explained conflicts,
  stop on infrastructure/audit failure, and report unprocessed rows. Preserve
  completed work and immutable commercial facts. CRM enquiry writes share the
  same inherited-open-work handoff policy in individual and bulk assignment.
  See `BULK_ASSIGNMENT_P13S.md`.

## Contact related records (P13S)

- Compose related sales/collection navigation in `application/crm/contact-related`.
  Contact visibility never grants access to its related records or their counts;
  reuse current resource scopes, module gates, sharing and native office/RLS.
- Match saved commercial participants by PERSON reference in the selected
  immutable snapshot. Do not infer identity from names or later contact changes.
  Load only the selected page/type. Delegate document listing/downloads to their
  existing source services; keep archive/storage metadata out of navigation.
  See `CONTACT_RELATED_RECORDS_P13S.md`.

## Company quotation designs (P13S)

- Register Quotation in the shared company document-template registry. Resolve
  the issuing company from the authorized opportunity's native office, and freeze
  the chosen publication and resolved issuer facts in each new quotation revision.
- Keep commercial-content templates separate from design selection. Loading a
  company design preserves prices, charges, participants and instalments; ordinary
  edits retain the saved design. Never re-resolve a live template while rendering
  historical revisions or downloading issued PDFs. Letterhead copies derive from
  archived branding layers. See `QUOTATION_COMPANY_TEMPLATES_P13S.md`.

## Unpriced extra collections (P13S)

- Keep unknown charges distinct from zero. Open the accepted known schedule;
  confirm a saved pending extra through the append-only receivable charge ledger,
  with a reason, source/request identity and current balance version. Preserve
  consideration, original instalments, payments and archived PDFs. No free-text
  addition may bypass accepted-source, currency, access or native reconciliation.
- Receipt notices disclose remaining unknown extras; changed balances invalidate
  prepared documents. Confirmation grants no tax classification or invoice rights.
  See `PENDING_CHARGES_P13S.md`. Migration 170 changes no existing business rows.

## Selected-text document font sizes (P13S)

- Store selected font sizes as bounded `fontSize` inline marks (integer points,
  8–36), including dynamic fields and list text. An absent mark inherits the
  normal body/heading style. Keep arbitrary CSS and font files outside templates.
- Resolve sizes through the shared document model and PDF renderer. Measure
  wrapping and line heights from the actual runs, retain other formatting and
  size list markers from their first text run. Opening an existing template does
  not add marks or publish changes; issued PDF archives remain fixed.

## Shared issuer and signature block (P13S)

- Use the shared `issuer-signature` section for company document sign-offs. It
  resolves company identity from the prepared payload, supports normal layout
  placement and columns, and remains unique alongside required source sections.
- Old layouts retain their original sign-off geometry. Company template editing
  exposes it as an unsaved block; only publishing saves its position. Keep issued
  archives fixed and honour disabled signatory and letterhead controls.

## Shared document layout columns (P13S)

- Use bounded one-to-three-column rows containing ordinary editor blocks and
  registered repeating sections. Keep source validation recursive; layouts cannot
  omit required facts by moving them into a container. Resizing retains content.
- Keep rendering in the shared PDF service, including independent continuation
  cursors, full-page branding, repeated table headings and protected footers. No
  industry-specific renderer or HTML/CSS engine. Presentation never rewrites
  accepted facts or issued archives. See `DOCUMENT_LAYOUT_COLUMNS_P13S.md`.

## Payment allocation and receipt balances (P13S)

- Reuse receivable schedule lines for payment purposes; do not introduce a
  free-text payment purpose that bypasses the ledger. Specific allocations must
  reconcile to the payment and each line's available balance; automatic allocation
  remains supported. Preserve immutable payment/reversal history and request-key
  identity, including optional payer bank/transfer details.
- Freeze and natively validate receipt balances as of issuance, with the account
  version and exact allocations. Later payment/refund writes invalidate a prepared
  review but never rewrite an issued PDF. Real Estate supplies accepted property
  facts through application composition; the shared receipt imports no industry
  module. Do not fabricate interest or payment discounts. See
  `RECEIPT_PAYMENT_DETAILS_P13S.md`.

## Optional catalog pricing (P13S)

- Store an undecided catalog price as null, distinct from an explicit zero. Show
  **Price not set** in inventory; selecting it in a quotation leaves the rate empty
  until staff enter an explicit negotiated price. Keep existing quotation numeric
  validation and accepted sales snapshots unchanged.
- Default a new item's blank currency from tenant Settings. Retain an existing
  item's saved currency when an update omits it. Imports capture the default once
  at upload in immutable source metadata; validation/import never look up a newer
  setting for those rows. Explicit per-item currencies remain supported.

## Unit nomenclature (P13S)

- Keep actual unit number and optional unit code separate from the catalog
  internal reference and database ID. Preserve company-entered case/punctuation
  and existing references. Never infer a physical number from a legacy code.
- Physical hierarchy nodes define number/code uniqueness, independent of launch
  phase. Addon-owned presentation/search/import identity hooks keep the generic
  catalog free of property assumptions. Freeze display labels in new quotations;
  never rewrite saved agreements or issued PDFs. See UNIT_NOMENCLATURE_P13S.md.
- Property import v3 uses `unit_number`, optional `unit_code`/`floor` and an
  automatically generated internal reference. Older jobs remain read-only.

## Item charges (P13S)

- Reuse `platform/pricing/item-charges` for catalog defaults and reviewed quotation
  lines. Percentages use only their own rounded line base; fixed amounts apply
  once per line. Copy defaults only on selection or explicit refresh. Never
  reconstruct or reprice saved agreement evidence from the current catalog.
- Carry item charges through saved calculations, documents and native partial
  billing. Preserve old snapshot shapes and allocations. Keep tax classification
  explicit; commercial charges must not silently become tax inputs.
- Template v2 appends optional charge columns to both import profiles. Earlier
  saved jobs remain read-only, preserving source/history. See ITEM_CHARGES_P13S.md.

## Standard catalog import (P13S)

- Keep code-owned, fixed template columns and no mapping screen. Catalog owns
  common fields/progress/duplicates; addons own their column profiles and canonical
  reference validation. Shared file parsing/CSV escaping stays in platform/imports.
- Validate without creating inventory. Bind resolved source identities at review;
  reauthorize/revalidate every bounded batch and use the same catalog write/audit
  as interactive creation. Skip duplicate codes without updates or invented sales.
- Keep original rows and completed markers immutable, creator-private and tenant
  scoped. Item, addon, audit and row result commit atomically; unexpected database
  failures roll back, never become correction rows. See CATALOG_IMPORT_P13S.md.


## Project launch phases (P13S)

- Keep prospective release phases separate from project structure. Phases belong
  to the canonical root; units opt in explicitly. Unphased units retain their
  existing availability. Never infer a phase from names or move existing sales.
- Keep addon admission rules behind the shared catalog `reservationBlocks` hook.
  Batch checks over already authorized IDs; native admission/assignment guards
  remain mandatory. Gate new holds only; preserve existing commitments, financial
  flows and issued document facts. See `PROJECT_LAUNCH_PHASES_P13S.md`.

## Multi-level project hierarchy (P13S)

- Keep parent links canonical and immutable in ordinary writes. Native triggers
  derive root and read-only ancestry indexes; never write hierarchy indexes
  from application code. Preserve existing root assignments, office and sharing.
- Keep the security-definer owner's required DML grants when restricting runtime
  index writes. A hosted owner can bypass RLS without being a superuser; native
  rehearsals must exercise that distinction. Migration 163 restores the protected
  hierarchy writer's INSERT grant without granting application writes.
- Use `modules/real-estate/hierarchy.ts` for descendant/ancestor queries. Selectors,
  counts and pages must keep native record scopes; do not enumerate a tenant's IDs
  or fetch the entire tree. Resolve names through ordinary directory RLS.
- Sales branch filters retain native source/privacy bounds without requiring a
  project-directory action. New property snapshots freeze their paths;
  issued files and historical facts are not reconstructed or rewritten. See
  `PROJECT_HIERARCHY_P13S.md`.

## Company ownership presentation and reassignment (P13S)

- Display saved company/office through the shared office-label adapter only after
  authorizing the source record. Never expose company administration or treat
  labels as write inputs. Keep labels out of persisted sales/audit snapshots.
- Explicitly recapture a creation form only after its own company/office chooser
  succeeds. Other drafts retain their captured version; phases and conversions
  inherit their saved parent/source. A creation preference never transfers data.
- Ownership reassignment is a separately reviewed offline operation with full
  linked-source, access, history and preservation checks. Keep the ordinary native
  immutability guards and current profile rules. See
  `PROJECT_COMPANY_OWNERSHIP_P13S.md`.

## Shared image preparation (P13S)

- Keep optional cropping in the shared browser File picker, before upload/reservation.
  Consumers own permissions, allowed types and size limits; KYC is the first use.
  Do not expose an editor for accepted private evidence or fetch signed originals
  into it. PDFs and Use original preserve their exact bytes.
- Reject empty/over-limit selections immediately with actual size and limit; clear
  the consumer's selected File so an earlier valid selection cannot be uploaded.
  Local thumbnails must be bounded before decoding, tied to the current File and
  revoked when replaced/unmounted. Never fetch accepted private evidence for them.
- Show upload progress from browser transfer events; keep server validation as a
  separate step. Transfer completion alone must not report accepted evidence.
- Lazy-load the cropper. Bound input bytes/dimensions before decoding, keep the
  working preview small, and export from the original bitmap at natural resolution.
  Apply phone orientation; retain PNG alpha and enforce final output limits. Cancel
  must not replace a selected file or create uploads. Release local image resources.
- Server content/size/checksum validation remains mandatory. Store only the
  confirmed upload; no crop data or identity bytes in ordinary logs/browser storage.
  See `P13S_IMAGE_PREPARATION.md`.

## Verification review queue and history (P13S)

- Apply native tenant/customer visibility before queue counts or pagination, and
  resolve the bounded page through canonical directory Read scopes. Keep source
  SQL in the application adapter; do not enumerate all IDs or filter hidden rows
  after paging. Queue responses contain no private facts/reasons/file metadata.
- Queue the latest undecided submission per customer and participant role. Review
  that exact revision using existing native review writes and global case-version
  tokens; do not silently switch to another role's most recent submission.
- Page revision history lazily and keep historical inspection read-only. Frozen
  requirement labels and selected originals belong to the saved revision. Recheck
  current source/evidence authority and disposal availability; never copy files or
  revive older approvals. See `P13S_VERIFICATION_QUEUE_HISTORY.md`.

## Controlled verification disposal (P13S)

- Limit disposal to actual internal tenant administrators. Retention disposal needs
  expired, unreferenced originals. Duplicate removal is a separate purpose: require
  identical checksum/size/type in the same customer and document category, preserve
  an older available original, and reject saved target references, holds and case
  transaction proofs. Pin the keeper during active removal and verify its storage
  integrity. Do not shorten tenant retention to remove mistakes. See
  `P13S_VERIFICATION_DUPLICATES.md`.
- Use preview binding, explicit confirmation and a private reason.
- Unused-upload removal is an explicit UNSUBMITTED purpose, available only to
  internal tenant administrators. A READY file must never have been selected in
  any saved submission, and must have no case hold, transaction proof or active
  keeper reference. It may be the last upload; retention publication is unnecessary.
  Preserve the existing disposal lifecycle and audit history. Repeat eligibility
  natively at every non-cancelled transition. See `P13S_UNUSED_UPLOAD_REMOVAL.md`.
- Quarantine a durable request before storage removal. Cancellation is PENDING-only;
  irreversible DELETING outcomes require versioned reconciliation after the native
  retry interval. Never treat unknown storage errors as absence or roll back intent
  after external deletion. Recheck authority and preservation after storage I/O.
- Keep native selection/hold/checkpoint guards, immutable tombstones and attempt
  history. Redact original name/size/checksum only through completed native disposal.
  Facts, saved references and issued documents remain retained. No automatic purge.
- Recovery must use the current disposal ledger, reject in-progress outcomes and
  reject restoring disposed originals. Backups keep their own expiry. See
  `P13S_VERIFICATION_DISPOSAL.md`.


## Verification retention and holds (P13S)

- Default accepted evidence retention to indefinite. Publish preview-bound,
  immutable tenant retention versions; configuration does not erase anything.
- Keep case preservation instructions in append-only, reasoned hold/release
  events with distinct Create/Cancel capabilities and fresh canonical source
  scope. Hold reasons are private; ordinary audit receives identifiers/action only.
- Read-only disposal review is administrative and needs private evidence Read.
  Holds, accepted transaction references and any saved submission take priority
  over finite periods. Use database time and bounded, batched decisions.
- Accepted originals/facts remain immutable. Do not extend abandoned-upload
  cleanup to accepted records or add a purge until controlled disposal, failure
  recovery and backup expiry rules are separately implemented and tested. See
  `P13S_VERIFICATION_RETENTION.md`.


## Verification checkpoints (P13S)

- Keep status-only participant summaries separate from private facts/evidence
  access. Apply canonical source Read, office/scope/sharing and internal-user
  boundaries; order checks use frozen participants, never live CRM fallback.
- Default checkpoints to Off. Publish previewed, versioned Off/Warn/Required
  settings explicitly. Include the primary customer; evaluate each selected role
  against its own latest submission, current policy and database-clock validity.
- Native confirmation/allocation/new order-document writes atomically check and
  mint immutable acceptance proofs. No direct proof writes or private identity
  values/files in proofs or ordinary audit. Required cannot be bypassed by module
  disablement. Preserve payment recording and existing PDF retrieval.
- Bind document preparation to verification state, recheck after storage I/O and
  retain existing idempotent retry semantics. Shared infrastructure owns the
  engine; modules contribute bounded source/action integration. See
  `P13S_VERIFICATION_CHECKPOINTS.md`.


## Private verification submission and review (P13S)

- Default ordinary contact/account collection to Customer. Only show a checklist
  selector for different configured requirements; transaction links carry the
  participant role as editor context. Never infer access or cross-role approval
  from a URL or identical fields/files. Role-scoped views must use the global
  caseVersion for writes and the selected role's review/status. Keep saved history
  and native role-specific checkpoints unchanged. See
  `P13S_VERIFICATION_CHECKLIST_CONTEXT.md`.
- Keep typed private facts in immutable, tenant/case/policy/role-bound submission
  revisions. Never overwrite master customer data, correspondence or tax identity.
  Require complete applicable facts and accepted evidence; reference original files
  through native same-case composite keys, without copying files per revision.
- Freeze evidence selection in the submission transaction. Native deferred checks
  enforce complete evidence; subsequent inserts, updates and deletes are forbidden.
  Corrections require a private reason and a new sequential revision.
- Separate verificationSubmissions Read/Create from verificationReviews
  Read/Approve/Cancel and private evidence Read. A source/case grant alone exposes
  no private facts or verdict. External logins are excluded. Reviewer actions also
  require fresh canonical source visibility and evidence Read.
- Prevent approval by the submitter and uploaders/finalisers of selected evidence,
  including administrators. Record immutable decisions and reasoned revocation;
  new revisions, policy changes and expiry never revive older approvals.
- Use database time for validity, fresh authority under the tenant lock before
  the operational mutex, and explicit expected submission/review/policy versions.
  General audit contains identifiers/counts/states only, not private reasons/facts.
- Lazy-load Details & review on first use, then keep it mounted across subtab
  switches. A human approval is role/policy-specific internal verification, not
  government verification or transaction acceptance. No implicit booking/payment
  gates, module activation or profile migration accompanies this increment.

## Private verification evidence (P13S)

- Keep evidence originals in the private tenant-verification bucket, never the
  public branding bucket or ordinary PDF archives. PDF/JPEG/PNG only, 5 MiB/file.
  Use authorised direct signed uploads to avoid the Vercel request-body limit;
  no server secret or ordinary Supabase write capability reaches the browser.
- Reserve a tenant/case/policy-bound immutable UUID path before signing. Validate
  actual bytes/size/type/structure and save the server checksum before READY.
  Pending or invalid files are not accepted evidence. READY means accepted file,
  not KYC approval. Recheck authority, subject state, policy and expiry after I/O.
- verificationUploads Read/Create/Cancel governs own staging metadata/actions.
  verificationEvidence Read independently gates accepted filenames and downloads,
  alongside case and canonical customer Read/scope. A collector need not browse
  colleagues' evidence. Module-off customers/accounts must not show the tab.
- Accepted bytes/metadata cannot be overwritten, cancelled or deleted. New files
  use new IDs. Keep 20 uncleaned slots/case and 100 unaccepted slots/business.
  Supabase upload links last two hours; cleanup waits three hours, marks uploads
  irreversibly abandoned under the database clock/lock, then removes only their
  objects. Storage failures retain retryable cleanup metadata; READY is excluded.
- Downloads check checksum and fresh authority, audit IDs only, and return a
  60-second attachment link in a separate tab. Already issued bearer links expire
  naturally. Do not log names, paths, hashes, tokens or file contents. Sanitise
  native adapter errors before the general API logger receives rejected rows.
- Include evidence objects in encrypted storage recovery and reconcile accepted
  references/checksums against the database backup. Bucket creation/checking uses
  an explicit environment/project; never silently change an existing public bucket.

## Customer verification foundation (P13S)

- Customer Verification is a separate default-off module. Its current canonical
  subjects are native tenant-bound CRM people/accounts; platform orchestration
  accepts a source owner adapter. Each additional applicant has their own case.
  Never infer approval from CIF, tax registration, a Won deal or a started case.
- Publish append-only VerificationPolicyVersion rows under the tenant security
  lock before the operational mutex. Preview hashes bind tenant, current version
  and the validated draft. Reads/migrations do not activate modules, grant access,
  publish policies or backfill cases. Policy publication is admin-only.
- Requirements are bounded typed fact/document definitions with person/business
  and participant-role applicability. No universal identity document is required.
  Identity facts, transaction addresses and tax identities remain separate.
- Cases retain an immutable canonical owner and collection-start policy. Start is
  idempotent; a newly started case is In progress, never Verified. Existing cases
  derive their protected review status from exact submission/review revisions;
  a case is not transaction acceptance.
- verificationPolicies Read/Edit and customerVerification Read/Create are separate
  grants. Case access also requires canonical customer Read, scope and Restricted
  sharing. Forced RLS and native insert guards mirror this boundary. External
  logins are excluded. Directory Read grants no evidence/reviewer authority.
- Audit copies contain IDs, versions and counts only. Private facts/files and
  reviewer decisions require their separate protected resources.
  Bookings, allocation, PDFs and payments have no KYC checkpoint in this milestone.

## Delegated introducing partners (P13S)

- Keep the tenant-bound CRM introducer FK and captured partner evidence as the
  canonical single-primary relationship. Do not introduce a duplicate current
  link table, dual reads or a tenant-specific permission bypass. Shared partner
  orchestration accepts typed source persistence; CRM owns its native adapter.
- Partner choices are a bounded ID/name/code/type projection. `partnerChoices`
  uses explicit Own/Managed teams/All supervision scopes; the administrative
  collaborator directory stays private. `partnerLinks` Read/Create/Edit grants
  separately govern linking and correction, bounded by the parent's Read/Edit,
  saved office and Restricted sharing rules. External logins self-attribute at
  creation and cannot delegate/correct an introducer, regardless of profiles.
- Saved additions, replacements and removals require a reason and source version.
  Acquire the tenant row exclusively before the shared operational mutex and
  re-resolve authority after waiting. Native triggers capture eligible evidence,
  advance only through the source version and append immutable typed history.
  UI checks never replace SQL permission/reason/evidence guards.
- Conversion keeps its enquiry lineage and accepted attribution. Later explicit
  corrections do not rewrite the enquiry, issued PDFs or confirmed snapshots.
  Reports use the existing canonical fields and must preserve total counts and
  amounts. Changing a CP never changes the salesperson, sharing, offices or login.
- Expose saved changes and recent history in a Partner / CP tab. Reload root
  fields after a child correction before accepting its advanced version. Do not
  publish stale editor drafts under a new source version.
- New permissions do not backfill grants or record limits. A central collections
  profile needs partnerChoices.read and partnerLinks.read/create/edit plus
  corresponding explicit limits, in addition to its existing parent permissions.
  Configure these through ordinary profiles; no named-user application logic.

## Editor typography (P13S)

- Company template settings use Content, Company, PDF style and Printing tabs.
  Keep digital logo/watermark controls under PDF style > Branding and physical
  letterhead availability/reserved space under Printing. Printing stays available
  independently of custom appearance. Retain mounted draft controls across tabs;
  preview/refresh actions are grouped separately from the publication action.
- The shared editor offers Normal text and H1–H6. Keep the existing H1–H3 PDF
  sizes; smaller levels use the same bounded body-size scale with an 8 pt floor.
- The title is an ordinary registered inline field inside a paragraph/heading;
  format it with the same Normal text/H1-H6 and alignment controls as any text.
  Do not add a separate title-style control. Company providers register and resolve
  document.title from accepted content; quotations use their frozen quote.title.
  Its explicit documentTitle marker identifies the visible title without guessing
  from text. Other fields cannot claim this marker. Historical unmarked fields
  retain their prior rendering. A leading marked title renders above references;
  a moved title follows body order, without a second automatic title.
- Add a title field only to the unsaved editing view, reusing one already present.
  Loading does not publish or persist changes. Keep title metadata for document
  names/downloads and preserve stored titleSize/titleAlign as the automatic-header
  defaults for unchanged layouts. Required sections, historical revisions and
  issued archives remain intact; no database migration or stored-layout rewrite.
- PDF appearance is configured manually. Do not add named appearance preset
  buttons or preset-application code. Keep saved appearance values intact; there
  is no stored preset identifier to migrate.
- Expose only Line height (1-3) and Space after (0-48 pt) under PDF style.
  The shared body toolbar has no selected-text spacing, document-spacing row or
  reset-spacing action. Enter creates a paragraph; Shift+Enter inserts a line break.
- Explicit appearance.lineHeight and appearance.spaceAfter govern editable text,
  headings, generated sections, table text and the sign-off, taking precedence
  over stored block spacing. Editor presentation and PDF precedence must agree.
  Preserve accepted named/numeric block data and historical geometry when a global
  value is absent. Opening a template never publishes or rewrites saved content.
- Preserve blank paragraphs and line breaks even at zero space after. A blank line
  uses line height; a paragraph adds space after. Keep table padding and protected
  footer/page-number geometry independent. Zero is explicit, not the default.
- Paste accepts validated spacing attributes for retained documents, never arbitrary
  CSS. No separate local spacing controls. Preserve formatting, registered fields,
  source sections, accepted quotation revisions, issued archives and letterhead
  rules; no database migration or saved-template rewrite.

## Readable access-profile names (P13R)

- Keep generated tenant identifiers in profile IDs. Display names should describe
  the profile's purpose. Use Profile consistently in the access-profile interface;
  account roles such as Staff/Manager remain a separate concept.
- The one-time readable-name migration targets only the exact generated ID,
  tenant-derived name and name key from the composable-profile migration. Preserve
  custom labels. Resolve name collisions with a readable numeric suffix; never
  merge profiles, permissions or assignments to reuse a name.
- A rename updates name/nameKey and advances profile version/updatedAt. Preserve
  IDs, grants, modules, archive state, assignments, user policies and business data.
  Keep historical migrations immutable and do not add runtime name aliases.

## Shared address book and transaction copies (P13Q)

- `platform/addresses` owns bounded address contracts, child CRUD and reusable UI.
  CRM supplies canonical Contact/Business account owner adapters. Use parent Read,
  Edit and Archive permissions and scopes; never invent a parallel address ACL.
  PartyAddress has a single tenant-bound person/business owner, forced parent RLS,
  immutable ownership, optimistic versions and per-purpose unique defaults.
- Serialize address/default changes on their parent and audit them in the same
  transaction. Default transfers version the demoted addresses too. Archive clears
  defaults; no hard delete. Address selection is lazy and bounded/paginated.
- The contact profile is its base correspondence address; an active named default
  takes precedence. Businesses use only their own address book. Resolve new
  defaults/selections with current directory permission and canonical record scope.
  New selections verify owner, active purpose and version under a row lock.
- Participant `information` remains correspondence; optional `addresses.billing`
  and `addresses.delivery` hold independent accepted copies. Address references
  identify the selected version, not a live link. Manual edits detach that purpose's
  reference. Retained copies survive master archive or directory access revocation.
  Preserve explicit blank rows and missing supplemental roles without backfilling.
- Freeze all purposes through quotation/order participant snapshots. Reuse shared
  address document blocks and registered optional sections for commercial outputs.
  Never resolve live addresses during rendering/download or alter approved tax
  identities, statutory signature controls or issued archives.
- The additive address migration changes no existing business rows or snapshots.
  Local and staging use their normal guarded migration workflow; production still
  requires a controlled migration/release before deploying queries for this table.

## Initial customer correspondence (P13P)

- CRM seeds transaction correspondence from readable, active contacts when an
  opportunity is created or a new person is added. Use the shared participant
  information initializer, preserving each saved row in full, including explicit
  blanks. A directory change must never synchronize into a saved CIF.
- Require current contact Read permission and the canonical contact record scope
  before copying defaults. Source opportunity access alone does not grant directory
  disclosure. Copy only registered correspondence fields, sanitize invalid old
  values independently, and never infer a buying company's address from its person.
- Existing sources without saved correspondence may offer authorized defaults in
  their edit draft. Reads and Cancel never persist them; explicit review/Save uses
  the existing version/configuration checks and audit. Retained participants do
  not refresh during reorder. Prune removed identities and seed genuinely new ones.
- Quotation revisions, orders and issued files continue using their accepted
  snapshots. No data backfill, stored-document rewrite or migration is needed.

## Digital and preprinted letterhead PDFs (P13N)

- Company settings supply optional letterhead defaults. A template's optional
  letterhead choice takes precedence: absent inherits, enabled:true uses its own
  bounded top/bottom reservation, and enabled:false disables print copies for
  that template. Keep this policy separate from resolved appearance.letterhead;
  never trust a supplied resolved profile instead of the reviewed template policy.
- Footer inheritance is independent: useCompanyFooter overrides the footer choice,
  and absent retains the existing useCompanyDetails behaviour. Address/contact/
  signatory defaults remain unchanged. Show inherited footer text as read-only;
  an explicit custom choice uses the template's appearance.footer.
- Apply policy only to new previews/preparations, under existing template/company
  version checks. Freeze the resolved profile/footer into accepted presentation;
  archived downloads never read current settings. This is per template, not an
  unreviewed override during individual document generation. Approved statutory
  issuer/print/signature controls cannot be bypassed by these generic overrides.
- Digital and print copies share body coordinates, page breaks, links, required
  notices, reference and page numbers. Mark automatic company branding only in
  the shared PDF renderer. Keep references above the physical footer reservation.
  Insufficient space fails clearly before issuance; absent settings preserve the
  existing layout exactly.
- Archive one digital PDF. Its immutable metadata records letterhead capability.
  Printing verifies the private archive size/hash and removes its marked branding
  layer on demand, without font/branding/source lookups or a second storage object.
  Files without this capability retain their original download; never rewrite them.
  Signed/AcroForm PDFs cannot use this transformation. Statutory print/signature
  controls stay separate.
- Use the shared source-document actions for order letters, receipts and commercial
  invoices/credits. Print downloads repeat all export/source/provider checks and
  historical reversal/credit acknowledgements. Return no-store PDF responses;
  never expose archive paths in list rows. Variant choice does not issue another
  reference or change idempotency/replacement rules.

## Unified document content (P13N)

- Standard formatting uses the same bounded document model and existing editor:
  lists (three levels, 120 total blocks), paragraph/line spacing, safe literal
  http/https/mailto links and mutually exclusive superscript/subscript marks.
  Keep the default PDF geometry when no spacing override is set. Numbered lists
  retain their start and hanging indentation; wrapped links use one annotation
  per line. Links never resolve remote content or open while editing.
- Paste retains supported semantic formatting while dropping external fonts,
  colours, images, scripts and unsupported CSS. Normalize pasted list numbering
  to decimal. Clear formatting retains dynamic fields, required source sections
  and list structure. Null spacing attributes are the unmodified document default.
  Required-section and field validation must traverse nested list paragraphs too.
- Company templates use one Content tab for title and the rich document body.
  Expand existing opening/terms tokens into literal editable text only in the
  unsaved client view. Keep their marks, alignment, newlines and source data.
  Opening a template never publishes or rewrites stored versions. The active
  layout is authoritative; retained plain wording supplies starter reset content.
- Compare drafts structurally, ignoring JSON object key order. Normalise editor
  default attributes so reverting or undoing changes restores the published state.
  Formatting must retain selection; insertion must preserve selected source blocks.
- Use the installed open-source Tiptap features for bold, italic, underline,
  headings, alignment, undo/redo, separators and page breaks. Underline and rules
  must pass the shared bounded schema and renderer. Preserve custom page-break
  parsing priority when generic horizontal rules are enabled.
- Keep company and PDF style controls separate, mounted and draft-safe. Starter
  reset must warn that body wording/formatting will be replaced. Retain explicit
  preview, review, optimistic publication and immutable issued downloads. Never
  duplicate plain opening/terms when a rich document body exists.

## Document field panel (P13M)

- Reuse `DocumentLayoutEditor` for company templates and quotation layouts. The
  searchable field panel inserts at the retained editor selection, including after
  keyboard navigation or searching. Insertion after a selected generated block
  preserves that block; Add paragraph retains its append behaviour. Search and
  tab changes do not save drafts or
  trigger PDF generation. Preserve read-only controls and explicit reviewed publication.
- Catalogues own available fields, groups and sections; templates store only the
  existing bounded node format. Fixed text and marked field tokens remain separate.
  Do not add arbitrary HTML/CSS, expressions, remote assets or a second PDF engine.
- Providers may return scalar `values` alongside their authorised blocks. Source
  owners merge them with shared values, with shared identity/financial keys taking
  precedence. Resolve only registered fields and freeze the resulting text in the
  issued payload; archived downloads never re-resolve current data.
- A provider can declare a required section's `alternativeFields`. Every registered
  alternative must appear to replace that section. This does not weaken other
  section requirements. Real Estate scalar fields use exactly one authorised,
  accepted unit; multiple units require the repeating section and must never fall
  back to the first unit. Keep these fields and examples in the Real Estate addon.
- Run the document layout/PDF/appearance/quotation suites, native order/receipt/
  invoice checks and `playwright.document-templates.config.ts`. Review desktop,
  mobile and rendered PDF screenshots, and exercise missing/ambiguous values,
  stale review, access revocation and unchanged archived downloads.

## Shared PDF presentation (P13L)

- Blank lines inside wording fields and separate editor paragraphs use the same
  vertical rhythm. Compact source sections group their accepted details, and the
  sign-off keeps its company, caption and contact together above the footer.
  Sample previews use explicit example correspondence; industry examples remain
  owned by their provider and never create tenant business records.
- Document fields keep booking, order and issue dates separate. `order.booking-date`
  reads the accepted quotation's `content.bookingDate`; `order.date` remains the
  saved sales-order date. An absent optional booking date prints `Not supplied`,
  without inventing a date. Republish affected tenant layouts explicitly; never
  rewrite an issued document or silently reinterpret an existing field key.
- Save reusable issuing address, contact, website, footer, signatory caption and
  payment instructions on the issuing company under Companies and offices.
  Company writes retain administrator authorization, optimistic version checks
  and protected audit history. The company is determined by the record's saved
  source office, never the current office selector or a project-name match.
- New quotation defaults copy the company's bank instructions. Applying a reusable
  quotation template preserves the quotation's bank instructions. Accepted
  revisions and orders keep their saved bank values. Letter, receipt and commercial
  invoice templates can opt into saved company document details; preparation copies
  those details into the frozen payload and company version invalidates stale
  previews. Issued downloads never resolve live company settings. Statutory tax
  issuer/signature details remain governed by their approved tax profiles.

- Company templates and custom quotation layouts use the bounded presentation
  schema in `platform/documents/appearance.ts`. Reuse `DocumentAppearanceControls`
  for editing. Presets change styling only; wording, accepted values and company
  assets remain separate. Keep the existing fixed font family and optimized logos.
- Carry presentation through samples and prepared document snapshots. Continue
  serving issued PDFs from their archived bytes. Styling must never recalculate
  payments, change authorization, remove required sections or rewrite old versions.
- A section's `compact` option prints every accepted table cell as labelled details;
  source headings, participant identities and paragraphs remain intact. It changes
  presentation only. Provider field/section registries remain authoritative.
- Preview generation is explicit. Do not introduce browser-based rendering, remote
  fonts/images, arbitrary HTML/CSS, or generation on editor keystrokes. Changes to
  shared pagination need long-row, repeated-header/footer and Unicode checks.
- Run the document appearance/layout/PDF/quotation unit suites and
  `playwright.document-templates.config.ts` for styling, review/publication,
  read-only navigation, mobile containment and compact-section regressions.

This is the baseline for new modules (API + UI) in this codebase.

## Optional UI guidance (P13H)

- Use `InfoHelp` from `components/erp/info-help` for explanatory content. It opens
  on click, touch, Enter or Space; Escape, outside click and the close action dismiss
  it and return focus. Rich paragraphs, lists and links fit a bounded scrolling body
  with a persistent heading/close action. Avoid native `title` as the only help.
- Shared `PageHeader`, `AccessPageHeader` and `Section` descriptions use this control
  by default. Set `descriptionDisplay="inline"` for essential record context or
  action warnings. Pass optional field guidance through `FormField.help`; keep the
  help control outside the actual label and outside accordion summaries.
- Keep validation errors, required input constraints, destructive confirmations,
  read-only/access notices and financial document classifications visible. Keep
  selected dates/timezones, office/status context, totals and chart page boundaries
  visible. Move only optional explanations; never hide data based on text length.
- Give standalone help a contextual title. Preserve structured content and existing
  permission gates. Help must not submit forms, toggle enclosing editors, navigate
  configuration cards or discard drafts. No API requests are needed to open it.
- Centre heading/label and icon rows with `items-center`; let the shared compact
  info slot retain its larger pointer target. Do not add negative margins or vertical
  icon offsets. Keep inline descriptions below the heading row and title/help pairs
  together when wrapping. Form label rows keep the same height with or without help.
- Put section-wide notes in the owning `Section`, `PageHeader`, summary section or
  draft panel's `help` prop. This combines them with the heading's existing info
  panel while keeping an essential inline description visible. Field-specific help
  belongs beside its label or control. Never leave an info-only row in a spaced
  body container; remove empty wrappers when moving guidance. Preserve its original
  visibility conditions and never nest help triggers in labels or action buttons.
- Run `npx.cmd playwright test --config playwright.info-help.config.ts` for the
  isolated interaction/mobile and report-regression checks. It uses synthetic UI
  fixtures with no database or saved hosted login.

## Built-in choice labels (P13J)

- Display fixed system choices in sentence case: `New`, `Contacted`, `In progress`,
  `Selected staff`. Use `enumLabel` from `lib/enum-label` for enum codes; reuse the
  same labels in filters and matching record summaries. Domain wording remains
  explicit: `enquiryStatusLabel` displays persisted `CLOSED` as `Lost`.
- Keep acronym casing such as GST, HSN, SAC, ID and INR. Inventory units have an
  explicit `inventoryUnitLabels` map, e.g. `Kilograms (kg)`; their stored codes stay
  unchanged. Write static descriptive choices in sentence case as well.
- Never apply case conversion automatically inside generic selects or with CSS.
  Customer/staff names, tenant-defined stages, custom field choices, provider
  names, brands, geographical names and codes retain their supplied spelling.
- Every enum option must have its original explicit `value`. Changing the text of
  an option without a value changes what the browser submits. Formatting belongs
  only to display labels, never validation, comparisons, imports or API payloads.
- Run `npx.cmd playwright test --config playwright.dropdown-labels.config.ts` for
  label, native/Radix submission, custom-name/acronym, enquiry/pipeline, inventory
  and leave-form regressions against the synthetic component host.

## Sales Order detail

Sales Order detail uses the shared access-aware record tabs and URL-backed record
view state. Keep the order reference, customer, date, value, source and immutable
terms notice visible above the panels. Application composition owns module-gated
documents, units and finance panels; domain UI must not import those modules.
Inactive panels are unmounted, so their lists and refresh timers start only when
opened. Keep confirmation requirements outside tabs. Quotation overview sections
can be selected for composition without recalculating or rewriting saved values;
ordinary quotation views retain every section by default. Run
`npx.cmd playwright test --config playwright.sales-orders-ui.config.ts` for the
isolated navigation, lazy loading, module/access, confirmation and mobile checks.

## Focused page sections (P13K)

- Audit the rendered view, not the number of sections in a source file: separate
  dialogs, conditional steps and existing accordions are not one long page.
  Keep paginated lists, calendars and short focused forms as they are.
- Use `SectionTabs` for grouped settings, operational detail sheets and reports;
  it reuses `RecordTabs` and URL-backed list state. Use the existing access-aware
  record tabs for domain records. Give each independent group a stable scope.
- Keep record identity, status, key totals, global filters, validation summaries,
  classification/access notices and save/confirm/cancel actions outside panels.
  Keep dependent module and record-access checks on their original content.
- Editable panels must use `keepMounted`: changing tabs must not discard draft
  fields, selected IDs or values included in `FormData`. Keep tab navigation
  outside read-only fieldsets. The shared tabs reveal hidden invalid fields and
  `FormField` server errors; ordinary field validation remains authoritative.
- Retain mounted multi-step controls when grouping previously concurrent panels
  (invoice document preparation and receivable receipts, for example). Continue
  using lazy panels where the original record workflow already loads on demand.
- A report KPI/drill-down must select its destination tab before scrolling to
  the records. Filters, calculations, date bases and existing pagination scopes
  must stay unchanged. Do not replace business handlers during layout work.
- Run `npx.cmd playwright test --config playwright.organized-ui.config.ts` for
  the synthetic UI regressions. It uses intercepted data and never writes to a
  tenant database. The focused shared-tab checks also run through
  `playwright.section-tabs.config.ts`.

## List API contract

- Params: `page` (1-based), `pageSize`, `sort`, `order`, `q`
- Response: `{ items, page, pageSize, total, totalPages }`
- Shared type: `types/api.ts` -> `ListResponse<T>`
- Notes:
  - Use `q` for simple text search.
  - `sort` matches a known column key; `order` is `asc` or `desc`.
  - Keep server-side pagination (do not load all rows).
  - List endpoints may optionally accept `status` filters when applicable.

## List navigation (P13I)

- Use `useListState` from `components/erp/list-navigation` for audited list controls:
  pagination, applied filters/search, sorting, column visibility, report selections
  and record tabs. Give each independent list a stable scope and each control a
  stable field name. Include a context identifier when multiple instances share a
  route. The `l.<scope>.<field>` query parameters are the source of truth; shallow
  history updates preserve other route parameters and do not reload the server page.
- Use `resetPages: true` on separate dataset-changing controls. Use `resetScopes`
  when a report or board controls independently paginated children. Bundled query
  objects still set their own page to 1 in filter handlers. Never reset pagination
  in a mount effect: that erases restored URLs. Page-size handlers reset to page 1.
- Supply `kind: "sorting"`, `"visibility"`, `"date-range"` or `"period"` for these
  shapes; nullable/dynamic shapes need a stable explicit validator. Date-only UI
  selections retain their calendar date across timezones. Invalid values fall back
  to the initial control value. Keep API validation and authorization in place.
- `PageHeader`, `AccessPageHeader` and `FormActions` restore the last matching
  internal return destination. `useListRouter` restores only query-free returns
  to the current/ancestor list, never fresh cross-view or query-bearing navigation.
  Use `ListBackLink` for plain Back links or
  `restoreList` on an existing access-aware link. Ordinary sidebar/record links keep
  their explicit destination. An explicit query constraint never restores a
  conflicting saved view. Do not use a caller-provided external return URL.
- The protected layout owns one `ListNavigationProvider`, keyed by tenant and user.
  It keeps at most 64 sanitized return addresses per identity in tab-local storage,
  with an in-memory fallback if storage is unavailable. Keep it above page boundaries.
  Business records, credentials, access decisions, unsaved drafts, selected bulk
  actions and lookup-dialog choices must remain outside this mechanism. Lists fetch
  current data through their normal APIs when reopened.
- A pager may pass `resolved` only for an authoritative successful response, with
  its real `loading` state. The shared pager corrects an out-of-range page after
  that fetch completes. Never clamp against loading, stale or failed-query totals.
- Run `npx.cmd playwright test --config playwright.list-navigation.config.ts` for
  the isolated navigation, real enquiry/core list, report and information-control
  regressions. All APIs in those fixtures are synthetic; they never change tenant data.

## Permissions
- Every module uses composable access profiles from the shared access resolver. Active profiles add action permissions; per-user resource/action record limits, module activation and tenant isolation remain mandatory bounds. Staff/Manager labels grant no business permissions. Tenant Admin retains security administration. See `docs/ACCESS_STANDARDIZATION_R9.md` for the current contract and migration.
- Teams are shared business data under `/users/teams`; CRM owns the sales workflow setting. See `docs/ACCESS_MODEL_R9.md` for module record policies and migration rules.
- Register each permission resource in `platform/access/catalog.ts` and the exhaustive `platform/access/resource-registry.ts`. The record-policy map is derived from that contract. Classify canonical roots/children, personal/source/composed boundaries and split resources explicitly; new schema models must be covered or deliberately classified as infrastructure. Offer scope choices only where every query path can enforce them. Registration never grants model/parent access or replaces native RLS. See `docs/RESOURCE_OWNERSHIP_R10.md` for admission checks and workspace readiness.
- Use `authorizeBusinessOperation(tx, identity, requirement, modules)` inside business transactions. It refreshes account status, profiles, resource/action rules, activation and team memberships, then binds the operation. A scheduling workflow must refresh after acquiring its shared lock.
- Register rules in `platform/access/rules.ts`. Missing or invalid entries deny access; adding a new permission never expands existing policies. Offer only scopes supported by the resource adapter. Read bounds every other action through `recordLimits`, including related source lookups and exports.
- Apply the same adapter to lists, details, writes, selectors, reports, exports and dashboards. Use `requireScopedWriteFields` for secondary archive/assignment changes; an Edit grant cannot stand in for Assign or Archive. Filters only narrow access.
- Supported records use shared selected-user/team sharing and Restricted visibility. Use `sharedRecordWhere` with the native owner/source adapter, bind database actor identity, and retain restrictive RLS for linked records and history. Sharing cannot grant a missing profile action or bypass None, activation, tenant or source privacy. See `docs/RECORD_SHARING_R9.md` for the support matrix and migration 111. Scheduling/conflict resources need a privacy-safe availability adapter before offering record sharing.
- Use `recordActionAccess(actor, resource, id, tx, probe)` after a scoped detail lookup. Pass its metadata to the shared record view with `loadAccess`; UI controls use the ordinary permission helpers. Metadata is a display hint; writes still enforce current server predicates. Batch list action probes through the same native predicates rather than reconstructing ownership in DTOs.
- Read-only details must not depend on edit-only lookup access. Gate optional directory/configuration loads by their own Read permission; `optionalReference` can omit a denied optional lookup. Primary records and writes must still fail on authorization errors.
- Security administration, customer/personal access, financial transitions and configured leave approval relationships remain explicit business rules. Team membership alone grants neither an action nor approval authority. Do not add tenant-specific access overrides, role fallbacks or module-local permission aliases.
- Server entrypoints establish an authenticated tenant identity; frontend checks never authorize server work.
- UI should only hide/disable; server is source of truth.
- Tenant provisioning/lifecycle actions must use `canManageTenants` and remain restricted to platform admin users.

## Shared tax contracts

- India statutory reviews, numbering and PDF particulars use the localization
  contracts in `platform/tax/localizations/india-statutory*.ts`. The invoice source
  adapter reserves numbers before external rendering, retains voided numbers and
  exact signed bytes, and enforces fresh Read/Create/Export bounds. Reuse the
  structured editor, shared renderer/storage and recovery inventory; do not treat
  print preparation as signed issuance or bypass unconnected signing/IRP gates.
  See `docs/STATUTORY_GST_DOCUMENTS_P13C.md`.

- Invoice tax portions use `platform/tax/invoice-allocation.ts` and actual active
  saved reservations against the native accepted agreement. Draft edits preserve
  prior version snapshots; cancellation/full credit releases original components.
  Never recalculate posted portions from current rates or create another debt.
  Tax-aware invoice/credit PDF issuance requires separate statutory controls.
  See `docs/INVOICE_TAX_ALLOCATIONS_P13B4.md`.

- Source pricing approval uses `platform/tax/source-pricing.ts`, the frozen
  preparation and exact reconciliation to the unchanged agreement. Source owners
  retain Read/Edit authority; native Sales Order acceptance freezes its approved
  evidence atomically. No current-master enrichment or commercial-charge label
  inference is allowed. Tax-aware orders require native accepted component
  allocations in invoicing. See `docs/QUOTATION_TAX_PRICING_P13B3.md`.

- Prepared source tax inputs use immutable native source/master-version links
  and `platform/tax/source-inputs.ts`. The source owns authorization and storage;
  no industry or current-contact fallback can supply missing saved identity.
  Preparation is not pricing approval. Prepared quotation revisions require
  separate immutable pricing approval before order acceptance.
  See `docs/QUOTATION_TAX_INPUTS_P13B2.md`.

- Tax agreement calculation uses `platform/tax/agreement.ts` and its explicit
  format/policy. Callers authorize and resolve source facts first; calculation
  never grants access, chooses statutory eligibility or reinterprets commercial
  charges. Partial amounts use remaining frozen component balances and retained
  actual allocations. The saved-profile preview is read-only administration,
  not an approval or invoice posting API. See `docs/TAX_AGREEMENT_P13B1.md`.

- Customer tax identities use `platform/tax/party` on canonical person/business
  owners. The source module installs its Read/Edit/Archive scope probe; shared
  code owns reviewed versions and validation. Missing details mean Not assessed.
  Master edits never enrich or rewrite accepted transaction snapshots. See
  `docs/CUSTOMER_TAX_IDENTITIES_P13A3.md`.

## External identities

- External collaborators belong to `platform/collaborators`, under the existing tenant-admin security boundary. A directory entry is not a login, employee profile, office membership or business permission. Supervisor responsibility never transfers access; preserve an unavailable saved supervisor until explicit reassignment, and validate current eligibility for new assignments/restoration. Login linking uses the shared account lifecycle with immutable `User.collaboratorId`, fresh external identity limits and workforce exclusion. External Staff is an authorization role, never employment. Archive suspends accounts and expires pending links atomically; restore never reactivates either. Reuse the shared profile, office, invitation and status APIs for external login controls; do not create separate partner grants. Use the pure `platform/collaborators/permissions.ts` mask for external choices and runtime permissions. Conditional status changes send `expectedStatus`; profile conflicts require explicit reload. See `docs/EXTERNAL_LOGIN_UI_R10.md`, `docs/EXTERNAL_LOGINS_R10.md` and `docs/EXTERNAL_COLLABORATORS_R10.md`.

- Partner introduction is source evidence, separate from assignment, sharing, office membership and employment. Use `platform/collaborators/attribution.ts` for source creation. External actors self-attribute; only Tenant Admin can explicitly select another partner. Conversion inherits original evidence, and ordinary edits never rewrite it. Null is no recorded partner, not proof of internal origin. Derive linked financial attribution through the canonical source, without duplicate child fields. See `docs/PARTNER_ATTRIBUTION_R10.md`. Reuse the shared introduction controls and evidence type. Report partner/saved-supervisor choices must come from readable source populations, with identical search/count/page/selected-label scope. Internal/external owner filters are separate from origin; company outcomes count canonical roots once. See `docs/PARTNER_REPORTING_UI_R10.md`. Activity reports and My Work reuse the shared attribution contract and `modules/crm/work-scope.ts`; origin filtering requires readable sales sources, and activity CSV intersects Read and Export record limits. Assigned-user performance is separate from the completion operator. See `docs/PARTNER_ACTIVITY_R10.md`. Receivable attribution traverses the canonical opportunity through the application source adapter; ordinary financial Read stays independent of source Read, while origin filters and choices require it. Reuse the balance SQL set for choices and keep selector search separate from record search. See `docs/PARTNER_FINANCIAL_R10.md`. Dashboard CRM/document aggregates, choices and paged drill-downs share module-owned SQL sets and fresh transaction authorization. Origin filters omit dependent widgets when source Read is missing; never show unfiltered figures as filtered results. Operational/project-directory totals keep their own basis. See `docs/PARTNER_DASHBOARD_R10.md`.

## Multi-tenant SaaS
- Appointments/booking orders use immutable native offices; children and linked appointments inherit their source. Bind captured office/version for new preflight and save; edits use their saved office. Validate new/expanded booking workplace coverage in tenant dates; hidden conflict and coupon usage checks require protected integrity projections. Bulk audits partition by office, and deferred constraints prove final operational/financial link coherence. See `docs/APPOINTMENT_OFFICES_R10.md`; booking staff choices use `modules/appointments/choices.ts` and `components/appointments/choice-picker.tsx`. Inventory uses shared catalogue definitions with native office balances and immutable purchase offices. Corrections require saved office/stock version; new forms capture office/preference version; booking/receipt postings derive amounts from canonical sources. Minimal saved-financial projections preserve purchase/invoice Read independently of catalogue permissions. See `docs/INVENTORY_STOCK_R10.md` for migration 129 and the local cutover contract.
- Workforce assignment choices use `modules/workforce/staff-choices.ts` and `components/workforce/staff-picker.tsx`, with captured office/version for new records and the saved office for edits. Search/count/paging and selected-label resolution must share the same eligibility/source scope. Retain saved assignees explicitly without certifying them as eligible for new assignments; never drop them through filtering. Shifts permissions do not delegate the generic directory. Roster drafts keep the clicked staff fixed. See `docs/WORKFORCE_STAFF_CHOICES_R10.md`; appointment staff choices follow `docs/APPOINTMENT_OFFICES_R10.md`.
- Roster browsing uses `modules/workforce/roster-read.ts` and its office/date-scoped staff page. Neutral live hours come from the protected projection; past minutes/bounds come from frozen history. Never reconstruct roster hours from optionally readable configuration or treat outside/unplaced/missing days as Off. Search/paging must preserve the same scope, and stale responses must not restore another page/date's data. See `docs/ROSTER_READ_R10.md`; assignment choices follow `docs/WORKFORCE_STAFF_CHOICES_R10.md`.
- Flexible weekly/recurring plans use immutable root offices and inherited child/audit boundaries. Capture creation context only for new records/clones; edits retain their source. Validate full dated-workplace coverage for new/expanded/activated windows. Preserve hidden-source timing through the protected adapter and keep clone audit identities within each office. See `docs/FLEXIBLE_PLAN_OFFICES_R10.md`.
- Daily slots/overrides use native immutable offices, captured context for new dates and source-office edits. Partition bulk audit arrays by office, retain slot IDs at matching positions and require Archive to clear the final slot. Use the protected dated-workplace projection for skip-weekoff selection; ordinary source Read cannot decide integrity timing or replace hidden sources. See `docs/DAILY_ROSTER_OFFICES_R10.md`; appointment staff choices follow `docs/APPOINTMENT_OFFICES_R10.md`.
- Tenant-admin office membership controls use `platform/companies/membership-editor.tsx` and the versioned membership API. Creation-choice previews must use draft grants and the same selected/count/page scope; never persist an intermediate grant or borrow the acting admin's own choices. Preserve drafts on 409 and require explicit reload; grants remain separate from actions, workplaces and teams. See `docs/OFFICE_MEMBERSHIP_UI_R10.md`. Onboarding forms share `OfficeMembershipFields` and the same draft resolver; new-account role/status describes the proposal, never caller authority. Keep grants optional, clear them when changing to customer/inactive, and revalidate at actual save/acceptance. See `docs/OFFICE_ONBOARDING_UI_R10.md`.
- The creation-office selector uses only self-service workspace endpoints and optimistic preference versions. Refresh its summary across tabs without remounting business drafts or broadening Read/report filters. Keep closed stored IDs distinct from active captions, resolve selected labels within the same permitted population as count/page, and clear controls on current authority loss. See `docs/WORKSPACE_OFFICE_UI_R10.md`.
- Operating companies/offices belong to the shared `platform/companies` directory, separate from control-plane `Organization`. Directory and membership administration are tenant-admin-only. R10 phase 2B adds native ownership and office RLS for sales roots and canonical children; direct account provisioning now accepts explicit memberships (see `docs/OFFICE_PROVISIONING_R10.md`); invitation onboarding uses the same transactional grants and fresh acceptance checks (see `docs/INVITATION_ONBOARDING_R10.md`); operational families, selectors and office controls remain release prerequisites. Directory placement and office grants never confer business actions. Capture creation context at form opening; linked records inherit their source office. See `docs/COMPANIES_COLLABORATORS_R10.md`, `docs/OFFICE_MEMBERSHIP_R10.md` and `docs/SALES_OFFICE_OWNERSHIP_R10.md` for the release contract.
- Tenant context is derived from host/subdomain (`lib/tenancy.ts`); API routes should use `requireTenantSession` (`lib/tenant-auth.ts`) for tenant-safe authorization.
- All tenant-domain reads/writes must filter by `tenantId`; avoid cross-tenant lookups even for internal helper queries.
- Source reports derive rows, absence tests and all totals from the same readable source population; never infer global absence from hidden records. An explicit office filter only narrows Read. Use tenant-calendar date boundaries and disclose the date basis. See `docs/REPORT_OFFICES_R10.md` for the coupon report contract.
- Database isolation is also enforced with Postgres row-level security (RLS) for tenant-owned tables.
- Tenant-scoped API/auth entrypoints must establish DB context through `lib/prisma.ts` helpers (`requireTenantSession`, `enterTenantDbContext`, `enterRlsBypassDbContext`) before issuing Prisma queries.
- Use RLS bypass context only for narrowly scoped platform/provisioning flows that intentionally cross tenant boundaries.
- All Prisma clients share one process-wide pool. The tenant adapter sets tenant, bypass and authenticated actor context transaction-locally, including for standalone queries; never introduce persistent session `SET` or a separate tenant pool. Supabase runtime uses transaction pooling; migrations retain their direct/session connection.
- After awaiting authorization, explicitly wrap database work in `runWithTenantDbContext` or (for authorized platform operations) `runWithRlsBypassDbContext`. An async helper's `enterWith` context does not propagate back to the awaiting caller; do not rely on it for subsequent route queries.
- Keep one shared database with strict tenant scoping in Prisma queries and model uniqueness constraints (`@@unique([tenantId, ...])` where applicable).
- Platform operations (tenant provisioning, status lifecycle, admin reset) are centralized under `/api/tenants*` and must validate platform-tenant scope (`PLATFORM_ADMIN_TENANT_SLUG`).
- Tenant management UI lives under `/settings/tenants` and is only visible/accessible for platform admin users.
- `/api/tenants` storefront listing excludes the `platform` control-plane tenant. Business tenants are provisioned explicitly and have no special default/fallback tenant.
- Use a dedicated platform tenant slug (recommended: `platform`). The obsolete `tenant_default` bootstrap record is removed by the retirement migration; do not recreate it in seeds or runtime code.
- Tenant admin profile management (name/email/phone/status/password) is handled via `/api/tenants/[id]/admin` and exposed from `/settings/tenants` row actions.
- Platform danger reset is handled via `/api/tenants/reset-all` (confirmation token required); preserve the configured platform-admin login tenant and allow optional platform-tenant preservation.
- Platform super-admin scope is provisioning-only:
  - allowed UI surfaces: `/settings/tenants` and `/settings/organizations`.
  - allowed API surfaces: `/api/tenants` and `/api/organizations`, including their child routes (plus auth/session endpoints).
  - block platform super-admin from domain modules/data routes (`/users`, `/services`, `/appointments`, `/inventory`, `/shifts`, `/leaves`, `/reports`, `/settings/*` except tenants and organizations).
- Tenant lifecycle transitions are status-based (`ACTIVE`, `SUSPENDED`, `ARCHIVED`); never hard-delete tenants through admin flows.
- Tenant admin credential recovery should use reset-token flow (`PasswordResetToken`) and tenant-aware reset URLs (subdomain/root-domain aware).
- Platform tenant records (slug matching `PLATFORM_ADMIN_TENANT_SLUG`) must be protected from accidental lifecycle mutations.
- URL generation/redirects in multi-tenant flows must be host-aware:
  - client-side links: use `window.location.origin`.
  - API-generated links: derive from `request.url` / request headers.
  - avoid fixed-origin env vars (for example `APP_URL`, `NEXT_PUBLIC_APP_URL`) for tenant-domain links.

## Shared implementation boundaries
- Company tax registrations, office registration mappings and immutable reviewed
  tax profiles belong to `platform/tax`, under actual Tenant Admin administration.
  Reuse the existing rate directory; published versions freeze exact rate facts
  and never reprice historical records. Industry labels do not establish tax
  treatment. India validation is localized; statutory calculations and issuance
  require the later P13 source/financial contracts. Configuration Read grants no
  business-source access. See `docs/TAX_CONFIGURATION_P13A.md`.
  Rate APIs and frozen operational percentages use exact decimal strings;
  reuse `platform/tax/arithmetic.ts` for exact percentage sums, rounding,
  inclusive extraction and allocations. Preserve each source's explicit rounding
  policy and saved financial amounts. See `docs/TAX_ARITHMETIC_P13A2.md`.
- Transaction participant snapshots use `platform/participants` through an explicitly authorized module source. Preserve stable person/business IDs, transaction-specific roles and copied source evidence; roles grant no login, record access, ownership share or payment liability. New quotation revisions obtain their display values and participant evidence from the same scoped source read. Orders retain the selected revision verbatim; never reconstruct missing historical IDs from current master relationships. Real Estate owns applicant labels, property projections and allotment eligibility. Opportunity participants use native source foreign keys/RLS and the ordinary Read/Edit action bounds; the snapshot builder alone grants nothing. Preserve unavailable accepted rows, require current directory Read for new/changed selections or explicit refresh, and replace atomically under source versions/security locks. Reload full parent fields after an independent child save before accepting the new parent version. See `docs/PARTICIPANTS_P1.md`, `docs/PARTICIPANTS_P2.md` and `docs/CUSTOMER_PARTICIPANTS_BOOKING_PLAN.md`.
- Customer correspondence is transaction data, separate from immutable participant identity evidence and the contact/business directory. Use `platform/participants` schemas and the owning source's native references, Read/Edit scopes and optimistic version. Published field requirements are bounded and versioned; preview their effect on canonical readable drafts before publication. Every Sales Order source supplies the confirmation acceptance adapter, validating its selected frozen revision against current rules and freezing the applied definition with confirmation. Never repair an old order from current contacts or rewrite historical form captions. Configuration Read does not grant publication; actual Tenant Admin authority and fresh action checks remain mandatory. See `docs/PARTICIPANTS_P3.md`.
- Commercial orders use immutable native references and date-only order dates; the tenant-private transactional sequence is infrastructure, not a browsable directory or permission resource. Preserve missing historical metadata without inventing dates/references. Creation review must bind its returned source ID/revision; current save/confirmation still reauthorize. Keep quotation-recorded dates, order dates, reservation expiry and payment dates distinct. Reuse the existing independent order/reservation/financial transitions. See `docs/BOOKING_COMPOSITION_P4.md`.
- Calendar-only offsets/conversion belong in `lib/business-time.ts`; platform and domain code must not import dashboard composition for date arithmetic. Booking-native stock posting belongs in the source-specific inventory adapter, while generic corrections and shared stock authority remain separate. Office/staff selector routes forward input to their owning module; validation and fresh post-lock authorization stay in that service. See `docs/ARCHITECTURE_BASELINE_R10.md`.

## Audit logging
- Composed audit reports use the closed `platform/audit/registry.ts` event-family registry and native source RLS. Count and page headers share one statement snapshot; list/detail checks refresh authority after the tenant security lock. New families require explicit audience, activation, source/privacy and negative isolation checks. Unknown families stay hidden, including for Admin. See `docs/AUDIT_REPORTS_R10.md` and `docs/RESOURCE_BOUNDARIES_R10.md`.
- Domain-changing APIs should write audit rows via `recordDomainAuditEventSafe` (`lib/domain-audit.ts`).
- Include `tenantId`, `event`, `entityType`, `entityId`, `actorUserId`, `actorRole`, and `requestId` whenever available.
- Include `before`/`after` snapshots for status transitions and key mutable fields.
- Required tenant-admin audit events:
  - `tenant.created`
  - `tenant.status.updated`
  - `tenant.admin.reset_sent`
  - `tenant.admin.updated`
  - `tenant.reset_all`

## Delete policy (global)
- Default: **restrict delete** if the record is referenced by other records.
- When allowed, perform **soft delete** by setting status to INACTIVE/ARCHIVED.
- Use 409 responses with a clear message when deletion is blocked.
- If there are no associations, hard delete is allowed; otherwise soft delete.
- Use confirmation dialogs for destructive actions (no toast confirms or `window.confirm`).

## Validation + types
- Define Zod schemas in `lib/validation.ts`.
- Export inferred types from the same file (no separate DTOs unless needed).
- Put reusable domain/UI types in `types/<domain>.ts` (example: `types/scheduling.ts`, `types/shifts.ts`) and import them instead of redefining per page.
- API: `schema.safeParse(body)` and return `{ error, details }` with `flatten()` on failure.

## Document issuance

- Company document template publication keeps a normalized saved-content baseline.
  Show a persistent version/issuance state and an inline success acknowledgement
  beside the action. Unchanged published content cannot create another version
  through the UI; edits require fresh review and failures retain their draft.
  Apply the confirmed PUT version in place, rather than reporting a failed refresh
  as a failed publish. Keep native server authority and stale-version checks.
  Run `npx.cmd playwright test --config playwright.document-templates.config.ts`
  for synthetic desktop/mobile publication and recovery checks.
- Visual company document layouts use the closed `platform/documents/layout.ts` schema. Source providers register scalar fields, required section keys and sample facts; resolve only explicit accepted values, never client-selected ORM paths or expressions. Keep repeated identities and mandatory financial/property sections intact. Freeze the resolved body with issuance and preserve historical template/file versions. Preview uses explicit sample data under actual administrator authority, never customer-directory reads. See `docs/DOCUMENT_TEMPLATE_EDITOR_P8.md`.
- Source-owned business documents use `platform/documents` and a typed owner/provider registered by application composition. Authorize Read, Create and Export record bounds separately, as well as each provider's source Read limits. Keep rendering/upload outside transactions and recheck fresh authority and the prepared fingerprint before immutable issuance/audit. Use source-owned native child tables, reviewed per-company template versions, explicit replacements and private exact-file downloads. Real Estate letter fields and eligibility belong in its provider. Do not infer missing historical participant/property facts on read or silently refresh accepted references. See `docs/DOCUMENT_ISSUANCE_P5.md`.
- Recovery inventories must include every native document version and its frozen asset references. Reuse the operator-only `scripts/document-recovery.cjs`; validate tenant paths, bucket privacy, sizes and saved checksums against the authenticated storage companion. Keep release manifests separate from the previously released inventory. Copied-data rehearsal utilities remain private, never application compatibility/backfill code. See `docs/PARTICIPANTS_P6_REHEARSAL.md`.

## Forms
- Use `FormField` from `components/form-field.tsx` for label/input/error.
- Use `useFormErrors` from `hooks/use-form-errors.ts` to map Zod field errors.
- For async form submits, use `Button` loading state (`loading` + `loadingText`) instead of text-only toggles; this shows a spinner and disables the action consistently.
- For large/dynamic master-data selectors (staff, services, products, suppliers, categories, templates), use shadcn searchable combobox (`components/searchable-select.tsx`) instead of plain `<select>`.
- Use the standard edit flow (list/detail pattern) used in Users: list view + dedicated edit page.
- Avoid bespoke split-edit panels for core admin flows unless explicitly required.
- Keep actions consistent with Users: primary save in page header; destructive actions require confirmation.

## Tables
- Use `components/data-table.tsx` with server-side pagination.
- Pass `totalRows` to `DataTablePagination`.
- Use `columnDef.meta.label` for column labels.
- Memoize column action handlers with `useCallback` and include them in `useMemo` deps.
- Use `useDataTable` from `@/hooks/use-data-table` for TanStack tables. This hook keeps the v8 instance and exposes a fresh view on each render. Keep the single compiler exception inside the hook. Use specific pagination, selection or filter state as effect dependencies because the returned view changes identity.
- Prefer the standard DataTable + DataTableToolbar + DataTablePagination pattern for admin lists.

## Operational service ownership
- Inventory mutations use `modules/inventory/transaction.ts`; refresh authority after shared/source locks and commit strict before/after audits with source, relation and stock writes. Use the shared `platform/transactions/tenant-operation.ts` lock for stock/scheduling/security coordination. New opening quantities and count corrections require signed movements. Stock is still tenant-wide until the atomic office-balance cutover; see `docs/INVENTORY_STOCK_R10.md`.

- Keep reusable order resolution, pricing and scheduling in `modules/appointments`; API routes are HTTP adapters and are not imported by domain modules.
- Use `modules/workforce/availability.ts` for staff working-time checks after endpoint authorization. Always supply the tenant ID and establish tenant DB context.
- Booking availability and plan guards use `modules/workforce/availability-blocks.ts` for private leave conflicts. Bind a real actor; the projection returns only unavailable dates and fails closed on lost authority. Hidden source rows or disabled Leaves must not make a staff member bookable. Do not return leave identifiers, classifications or reasons from availability. See `docs/SCHEDULING_PRIVACY_R10.md`; remaining operational office ownership is still a release prerequisite.
- Booking collisions use `modules/appointments/booking-integrity.ts` for private conflict flags/counts and paged busy intervals. Hidden appointments must still block bookings, leave approval, incompatible plan changes and scheduling-mode switches. Exclusion IDs must first be resolved through ordinary record access; source details for conflict resolution still require their own Read access and RLS. Keep locked final checks after advisory suggestions. Do not turn these integrity projections into record/assignment directories.
- Booking/plan working hours use `modules/workforce/working-time.ts`, not ordinary schedule, Flexible-plan or override queries. The protected projection preserves override and Flexible/Standard precedence without source identifiers, labels or off-day causes. Shared-template booking guards cannot derive affected staff only from visible sources. Native Standard schedules have immutable office ownership; defaults follow dated workplaces, never creation preferences. History is written only through the bounded canonical database writer, independently of source schedule Read. See `docs/EFFECTIVE_WORKING_TIME_R10.md` and `docs/STANDARD_SCHEDULE_OFFICES_R10.md`; Flexible/override and other operational ownership remains pending.
- Use `modules/inventory/stock-service.ts` for shared stock delta operations inside the caller's transaction. Appointments owns booking status effects and movement descriptions in `order-stock.ts`.
- Catalog-use authorization lives in `modules/services/policy.ts`; do not import the Services HTTP wrapper solely for that check.
- Inventory product/purchase rules live in `modules/inventory/{product-service,purchase-service}.ts`; call them within the inventory API's authorized tenant context. Reuse their projections, serializers and validation rather than copying query payloads into routes.
- Inventory category/supplier rules live in `modules/inventory/{category-service,supplier-service}.ts`; Services catalog/category rules live in `modules/services/{catalog-service,category-service}.ts`. Keep their shared field selections and service relationship validation in the owning module. Call these services with parsed input inside the existing authorized tenant context; route wrappers continue to enforce activation, permissions and audits.
- Purchase receipt updates lock the tenant-scoped purchase row before checking status and preserve cumulative received quantities. Keep line, stock and movement changes in one transaction.
- Dashboard query providers belong to their source modules and must skip domain queries when activation/read access fails. Cross-module response composition belongs in `application/dashboard`.
- Workforce leave definitions/groups, request rule/timeline helpers and notifications belong in `modules/workforce/leave-*`; shift template rules belong in `shift-templates.ts`. Supply tenant scope explicitly. Relationship replacement helpers must run in the caller's transaction; keep module/action access and audit wrappers at API entry points. PATCH validation must preserve omitted values rather than apply creation defaults.

- Leave request list/detail/submission and review/cancel/revoke/bulk workflows belong to `modules/workforce/leave-request-service.ts`. Routes retain parsing and HTTP conflict responses; `withWorkforceApi` retains module/action gates. Use conditional status writes, keep past roster updates in the status transaction, and report/audit/notify only rows actually changed by bulk review. Booking conflict enforcement remains active even when booking details are hidden by module/permission checks.

- Workforce leave-option/approved-list queries live in `leave-query-service.ts`; standard schedules/assignments live in `shift-schedule-service.ts`. Reuse their ordered projections and date/paging validation. All standard schedule mutations share the tenant-specific transaction lock; keep overlap checks, default replacement, block/assignment replacement and history capture inside that transaction. Displaced-default permissions and audit IDs are determined under that lock. Invalid staff selections must never broaden a query or silently save a subset.
- Leave requests have immutable office ownership and retain personal Read after transfer; reviewer access also requires the source office and configured approval relationship. Keep private roster evidence in `StaffRosterLeaveSnapshot`, with source RLS and canonical database hydration. Generic history must not contain private leave fields or reveal the leave cause. Use the shared creation-office snapshot on Apply leave; submit and audit under the scheduling transaction. See `docs/WORKFORCE_OFFICE_OWNERSHIP_R10.md`; other operational ownership remains pending.

## CRM interface
- Keep CRM page layouts within `pageClass`, with `AccessPageHeader` for the title, back link and actions. Use `Section` for named sections and `Surface` for list/filter panels. Embedded lists have section headings, not additional page headings.
- Place the primary save and navigation Cancel together in the page header with `AccessFormActions`. Associate the save button with its form ID. Keep independent actions (completion, notes and scheduling a reviewed plan) in that section's right-aligned `ActionBar`. Preserve confirmation dialogs for destructive actions.
- Use `Select` for fixed choices, `RecordSelect` for searchable server-backed records, and shared `Input`, `Textarea` and `Checkbox` controls. Retain labels, disabled permissions and required-field validation. Do not add visible native select controls in CRM.
- Keep search and the main status filter visible. Group additional filters in `Filters` with reset controls and an active-filter count.
- Use `TablePagination` with DataTable, or `Pagination` for reports, board columns and timelines. Show the record range on the left, centered Previous / Page / Next controls, and page size on the right. Narrow sections move centered page controls to a second row. Keep server-side paging and reset to page one when filters or page size change.
- Render customer interactions and record history through `Timeline`, with actor, event, timestamp and message. Keep internal-note forms within the history section.
- Shared presentation components live in `components/erp` and are imported directly. Permission-aware page actions, tabs and record editing live in `platform/access/{record-page,record-tabs,record-view}`. Use those access components for protected record views; do not recreate CRM alias files.
- Keep inline-size containment on the CRM layout boundary. The surrounding app shell is a flex item; wide tables and board columns must scroll inside CRM instead of expanding the document on mobile. Verify layouts within that shell as well as isolated previews.

### Responsive lists

- For flat record lists, opt in through the `responsive` prop on `DataTable`. See `tests/browser/fixtures/responsive-table-preview.tsx` for a working example. Omit the prop for comparison grids, grouped headers and existing tables that should retain horizontal scrolling.
- Supply a stable `getRowId`, an accessible list `label` and a `rowLabel` that distinguishes records in menu and disclosure buttons. Only pass permitted columns and actions. Use the existing TanStack row model, filters, selection logic and `TablePagination` in the calling view.
- Key `columns` by TanStack column ID. Mark secondary fields with `placement: "detail"`. They remain available through Show details below 960 px. Hidden columns stay hidden. Below 640 px each row becomes a list item. Mark a title, optional subtitle, badge and selection control with the corresponding `placement`. Other values use their header or explicit `label`. Set `mobileHeader: true` to retain a custom header control on phones. Use `placement: "action"` for an existing row control that belongs beside the mobile title. Selection headers are retained automatically. Supply a `label` on the selection column to show a visible instruction beside the checkbox on phones.
- Use `numeric: true` for right-aligned tabular values and keep formatting in the cell renderer. Use the shared `StatusBadge` for labelled states. Compute status and authorisation in the owning module. Pass permitted row commands through `actions` and keep dialogs outside the changing layout.
- For long monetary fields use `stackedFields: "rows"` to pair each label with its amount on phones. Use `details` for supplementary information available at every width. Only include data the user may see.
- Test with the narrowest supported panel and longest values. Override `widths: { compact, full }` in CSS pixels if your columns need more room. Run `npx.cmd playwright test --config playwright.responsive-table.config.ts` for the isolated preview and regression suite.

## Record detail views
- Projects/subprojects use the shared `AccessRecordTabs`, `ReadOnlyFields`, `RecordMenu` and `EditPanel` from `platform/access/record-tabs.tsx` and `components/erp/record-detail.tsx`. Reuse these when adopting the pattern in other CRM records; do not copy panel/tab markup.
- Saved records open read-only. Focused edits use the panel's fixed Cancel/Save footer and discard confirmation. Creation retains the standard page-header form actions.
- Mount related lists only in the active tab. Keep server paging and permissions. Empty lists omit pagination but retain filters needed to recover archived or filtered-out records.

## Email templates
- Put templates in `lib/emails/*`.
- API routes import templates and pass `subject/text/html` into `mailer.sendMail`.

## Settings
- Global settings live under `/settings` (admin/manager).
- Start with locale, currency, time zone, date format, time format, first day of week, currency symbol placement, and number format.
- Store working hours in settings with day-based periods (WORK/BREAK) and allow multiple breaks.
- Support special date overrides in settings (date-specific periods override weekly hours).
- Validate working hours/overrides: start < end and no overlapping periods.
- **Date storage:** persist date-only values as Postgres `DATE` (Prisma `DateTime @db.Date`) and use ISO `YYYY-MM-DD` in APIs.
- **Date display:** format dates for UI using `settings.dateFormat` (use `lib/date.ts` helpers).
- For calendar dates use the shared `<Input type="date">` with an ISO value and change handler. It displays the business date format, accepts an explicit ISO paste and keeps the native calendar picker. Use `DateInput` with `onDateCommit` for override rows that commit on blur. Keep date-and-time controls separate.
- Use settings for formatting (no hard-coded currency/locale).
- Settings selectors for locale/currency/time zone should use shared constants from `lib/constants/localization.ts` (with custom-value fallback when existing data is outside curated options).
- Settings API is dynamic (no caching).
- Taxes are managed in `/settings/taxes`; appointment orders can apply multiple selected taxes and pricing must be server-authoritative.
- When formatting values (currency/locale), ensure memoized columns include formatter dependencies.
- Large dialogs should have `max-h-[80vh] overflow-y-auto`.
- For long forms, keep the footer outside the scroll area (scroll only the form body).
- Apply the fixed-footer dialog pattern across all form dialogs.
- Package item pickers should include a local search input.
- Shift templates are managed outside Settings (see Shifts module).
- Seeds admin tools live under `/settings/seeds` with admin/manager access.

## Seeding + reset conventions
- Seed/clear operations are API-driven via `/api/seeds` and must remain role-gated (`canManageUsers`).
- Seed/clear operations must be tenant-scoped to the current tenant context (host/session tenant); never run cross-tenant deletes from this API.
- Seeds must not create/update/delete admin users; admin records are preserve-only.
- Seeds must not modify global settings (`AppSetting` + working hours/overrides).
- Seed groups should be dependency-aware (auto-run prerequisites), and response should include executed groups.
- Seed users should include 5 customers, 5 staff, and 2 managers (non-admin only).
- Seed services should include at least 10 services and include `ServiceType.PACKAGE` examples with `ServicePackageItem` composition.
- Seed tax defaults:
  - services use GST (`GST 18%`).
  - inventory products use VAT (`VAT 5%`).
- Seeding services must also seed staff eligibility (`StaffServiceEligibility`) for seeded staff/users.
- Seeding appointments must snapshot taxes correctly on order lines and order tax summaries (do not hardcode zero tax).
- Full clear action preserves only admins + global settings and returns deleted counts.
- Module clear actions must support:
  - preview (`previewModulesClear`) with delete counts + expanded modules.
  - execution (`clearModules`) with dependency-aware expansion and safe delete ordering.
  - modes: `strict` (error on missing dependencies) and `include_dependents` (auto-expand).
- Module clear ordering should delete leaves first to satisfy FK constraints:
  - `appointments -> coupons -> purchases -> inventory -> shifts -> services -> taxes -> users`.

## Module checklist
- Prisma model + migration (if new data).
- Zod schema + inferred type in `lib/validation.ts`.
- API routes under `app/api/<module>`.
- UI page under `app/(protected)/<module>` with DataTable + dialogs.
- Permissions enforced in API + layout guards.
- Update navigation in `components/app-sidebar.tsx` (use submenus for grouped routes like Users + Invitees).
- Keep Users page actions minimal (no Invitees button inside the Users view).
- Add icons to main nav items (lucide) for quick scan.
- Sidebar sub-menu buttons should be full width for consistent hover styling.
- Sidebar sub-menu container uses left padding only (no right padding).
- Use extra vertical spacing between menu items for breathing room.
- Menu buttons use extra horizontal/vertical padding for touch targets.
- Invitees list supports status filter (pending/accepted/expired) via `status` query param, defaulting to pending.
- Service categories module lives under `/services/categories` with admin/manager access.
- Services module lives under `/services` with admin/manager access and uses standard list params/response.
- Services can define default taxes (from `/settings/taxes`); booking forms should preselect these taxes and still allow manual overrides.
- Services must define a default tax mode (`EXCLUSIVE` or `INCLUSIVE`) with their default taxes; booking line items snapshot both values at the time of booking.
- Appointment order tax calculation is line-based (per service line tax mode + tax ids) and order-level tax rows are aggregated summaries.
- Packages are services with `type=PACKAGE` and must include package items (services).
- Staff eligibility: default allow all services; if any eligible services are stored, treat as an allow-list.
- Manage staff eligibility in the staff profile page (not in the general user create/edit form).
- Staff profile includes documents list (type/number/link/validity), and certifications list (with issue + expiry dates).
- Staff scheduling uses shift schedules (start date + shift blocks) and staff schedule assignments with date ranges.
- Staff profiles support scheduling modes:
  - `STANDARD`: schedule/assignment driven (default).
  - `FLEXIBLE`: supports two layers:
    - recurring base pattern (`cycleLengthWeeks`, `validFrom`, optional `validTo`) via `/api/shifts/flexible-patterns`.
    - week-specific override plan (`week -> days -> slots -> breaks`) via `/api/shifts/flexible-week-plans`.
    - availability should resolve as: weekly override -> recurring pattern -> legacy date slots (backward compatibility only).
- Shift schedules use week off day 1 and optional week off day 2 with week-of-month selection.
- Do not allow schedules or assignments to start in the past.
- Repeat day counts skip week off dates; shift blocks loop in order indefinitely, and assignments control when a schedule applies.
- A single global default shift schedule can be marked and applies to staff without explicit schedules.
- Roster displays only shift schedules; if no staff schedule and no default schedule, show empty.
- Roster should merge sources in precedence order: leave -> override -> flexible weekly override -> flexible recurring pattern -> assigned/default schedule.
- Roster overrides apply shift templates or mark a date range unavailable for a staff member (skip holidays/week off optional).
- Shift overrides must not conflict with booked appointments. Require a resolution action (cancel, reassign, or reschedule) before applying changes.
- Leave definition day-length policy should use only:
  - `minDaysPerRequest`
  - `maxDaysPerRequest`
  - treat `maxConsecutiveDays` as deprecated in API/UI and keep it internally mirrored to `maxDaysPerRequest` only for DB backward compatibility.
- Appointment domain contracts live in `types/appointments.ts` (status/action/request/response and row/form shapes).
- Appointment conflict resolution payloads must use `appointmentResolveSchema` in `lib/validation.ts` for API validation.
- Appointment booking uses one shared form component/model, opened from both calendar cell click and "New appointment" action.
- Billing-oriented appointment creation/editing should use dedicated full pages (`/appointments/new`, `/appointments/[id]/edit`) rather than modal-only flows.
- Appointment order APIs live under `/api/appointments/orders` and persist invoice-style bookings (lines + coupons + totals).
- Appointment order lines store `startAt/endAt` and link to `Appointment` via `Appointment.orderLineId` when booking is confirmed.
- Appointment orders support two line types:
  - service lines (`AppointmentOrderLine`) for schedulable services/staff/time windows.
  - product lines (`AppointmentOrderProductLine`) for inventory sale items (non-schedulable).
- Product lines must not create/update `Appointment` schedule rows; only service lines participate in slot scheduling.
- Order pricing totals (subtotal, discounts, coupons, taxes, grand total) must aggregate across both service and product lines, with server-authoritative calculations.
- Coupons support multiple codes; keep phase-1 rules simple and deterministic (server-authoritative pricing).
- Coupon definitions are managed in `/appointments/coupons` via `/api/appointments/coupons` (CRUD).
- Coupon reporting endpoints should live under `/api/reports/*` with list pagination shape (`items`, `page`, `pageSize`, `total`, `totalPages`) and role-gated access.
- Coupon definitions support scope metadata for enforcement:
  - `appliesTo`: `ORDER`, `SERVICE_LINES`, or `PRODUCT_LINES`.
  - allow-lists: `allowedServiceIds`, `allowedCategoryIds`, `allowedProductIds`.
  - thresholds/rules: `minSubtotalCents`, `stackingMode` (`STACKABLE` or `EXCLUSIVE`).
  - usage caps: `maxUses` (global), `maxUsesPerCustomer` (per-customer limit).
- Coupon scope fields should be backward compatible: default to order-wide + stackable + no allow-list restrictions.
- Appointment order pricing enforces coupon scope server-side:
  - eligibility is line-based (service/product/category allow-lists + `appliesTo`),
  - `minSubtotalCents` is evaluated against the coupon's eligible line subtotal at apply time,
  - `EXCLUSIVE` coupons do not stack with other coupons,
  - `maxUsesPerCustomer` blocks coupon application once the customer reaches the configured limit.
- Appointment create/update APIs must enforce staff availability against schedules + overrides + week-off/break windows (not only overlap checks).
- Appointment UI should call `/api/appointments/availability` as a pre-check and show inline slot status before submit.
- Appointment flows should expose explicit actions for Edit, Reschedule, and Cancel (with confirmation for cancel).
- Appointment list edit/reschedule should be order-based only:
  - if `appointment.orderLine.order.id` exists, route to `/appointments/[orderId]/edit`.
  - legacy/non-order appointments should not fallback to modal edit.
- Shifts module lives under `/shifts` with admin/manager access and uses standard list params/response.
- Shift schedules live under `/shifts/schedules` with admin/manager access.
- Shift templates store a single shift start/end with optional breaks and are reusable across schedules/overrides.
- Shift template deletion is blocked when assigned to staff (409 response).
- Roster UI lives under `/shifts/roster` and uses Syncfusion Scheduler (month view).
- Scheduler hides non-business hours with `showNonBusiness: false` and business hour bounds.
- Inventory module lives under `/inventory` with admin/manager access and uses standard list params/response.
- Inventory module subroutes: `/inventory/categories`, `/inventory/suppliers`, `/inventory/purchases`.
- Inventory products require CP (`costPriceCents`) and MRP (`mrpCents`), support multiple suppliers, and can define default taxes from `/settings/taxes`.
- Supplier tax identity must remain global (not country-specific): use `isTaxRegistered` + `taxRegistrationType` (`VAT`, `GST`, `SALES_TAX_ID`, `EIN`, `OTHER`) + `taxRegistrationNumber` instead of single-region fields like GSTIN-only labels.
- Inventory product units are standardized via shared constants (`lib/constants/inventory.ts` -> `INVENTORY_UNIT_OPTIONS`) and validated in API schemas (no free-text units in create/update flows).
- Country pickers should use shared constants (`lib/constants/countries.ts` -> `COUNTRY_OPTIONS`) instead of free-text country inputs, including supplier/profile/user forms.
- State/province input should be country-aware using shared mapping (`lib/constants/countries.ts` -> `COUNTRY_STATE_OPTIONS`): use dropdown when mapping exists, otherwise keep free-text fallback.
- Product-supplier links store supplier-specific SKU/cost/min-order/lead-time with a single preferred supplier.
- Purchase receipt updates inventory stock by writing stock movement ledger entries (`InventoryStockMovement`) and incrementing on-hand quantity.
- Booking product sales/restores must adjust inventory on-hand and write stock movement ledger entries:
  - `BOOKING_PRODUCT_SALE` for deductions.
  - `BOOKING_PRODUCT_RESTOCK` for restores.
- Stock adjustments for booking product lines are status-transition based:
  - `DRAFT/CANCELED -> CONFIRMED/COMPLETED`: deduct.
  - `CONFIRMED/COMPLETED -> DRAFT/CANCELED`: restore.
  - edits within impactful statuses apply quantity deltas.
- Return 409 for stock conflicts (e.g., insufficient stock) with a clear message.
- Inventory delete policy follows global rules: soft delete via `INACTIVE` when references exist; hard delete only when unreferenced.
- List pageSize max is 100 unless explicitly raised (align UI requests accordingly).
- Seed helpers live in `scripts/` (use `seed-service-categories.js` for defaults).
- Services seed: `scripts/seed-services.js` (requires categories).
- Reuse shared date range picker UI instead of duplicating range popover logic:
  - component: `components/date-range-picker.tsx` (shadcn `Button` + `Popover` + `Calendar`).
  - current consumers: dashboard and appointments pages.
  - appointments table date filtering should send `startDate` and `endDate` to `/api/appointments`.
  - date range picker should support explicit boundary edits (`From`/`To`) and allow restarting range selection cleanly after a completed range exists.

## CRM record detail and editing

Use the shared record view/form boundary for saved CRM records. Keep related
lists in lazy record tabs, show read-only summary sections, and open the shared
edit panel from section actions. Reuse Section for collapsible form sections
and DraftPanel for small configuration editors. See CRM_RECORD_VIEWS.md.


## ERP shared UI foundation (2026-10-03)

- Use `components/erp/page` for headers, surfaces, action bars, filters, toolbars and creation Save/Cancel controls.
- Use `components/erp/section`, `controls`, `pagination`, `record-select` and `record-detail` for common presentation.
- Neutral components must not import business modules or authorization hooks. Callers determine allowed actions and tabs; APIs enforce them.
- Permission-aware record components live in `platform/access` and consume the application route provider. Neutral `components/erp` presentation has no authorization dependency. Both are reused directly across modules.
- The focused edit-panel pattern supersedes the earlier dedicated-edit-page-only guidance when migrating large record views.

## Cancelling screen reads

For reads that follow a record, page or filter, return `startRequest` from
the React effect. Pass its signal to the request, check `signal.aborted`
before applying the result or showing an error, and return a cleanup function
for any debounce timer. See `lib/start-request.ts` and
`tests/start-request.test.cjs`. Keep writes in explicit user actions.

Derive selections from current inputs where possible. If changing records
must also discard an editor's local draft, give the editor a key based on
the record identity. Keep drafts intact during a refresh of the same record.

## Calendar dates and tenant timestamps

Use `useDateFormatter().formatDateOnly` for database DATE values, including
serialized midnight-UTC values. A leave date must not change with browser timezone.
Use `formatDateTime`/`formatTime` for instants, using the tenant date format,
locale, timezone and 12/24-hour setting. The hook shares one display-settings
request; do not fetch preferences per row. Its legacy `formatDate` method remains
for callers that intentionally supply browser-local Date objects.

Use `lib/business-time.ts` to convert an entered tenant wall time to an instant.
Reject nonexistent or ambiguous daylight-saving times rather than guessing.
Keep API persistence as UTC instants and use epoch arithmetic for durations.
CRM's work-time entry point re-exports these shared helpers for compatibility.


## Workforce daily roster ownership (R2(d), batch 7)

- Daily overrides, flexible slots and history queries belong to
  `modules/workforce/roster-service.ts`; routes parse input and return responses.
- Use `modules/workforce/roster-history.ts` with an explicit tenant ID. Database
  DATE values use UTC calendar arithmetic; use the business timezone only for
  appointment instants and the past-history cutoff. Never use server-local date
  getters for database DATE weekday, iteration or persistence.
- Daily roster saves/deletes and history changes share a transaction. Use
  `schedule-transaction.ts` for standard schedules/assignments and daily roster
  writes; weekly/recurring plans and standalone appointment creation also participate.
  Appointment edit/cancel/bulk resolution also participate; order writes, leave
  transitions and staff-mode writers still need coordination.
- Keep unrelated/skipped history snapshots unchanged and retain permission-based
  appointment conflict redaction. Missing or foreign staff filters must not widen
  a query to the full tenant roster.


## Flexible scheduling ownership (R2(d), batch 8)

- Use `modules/workforce/flexible-plan-service.ts` for weekly plans and recurring
  list/detail/save/clone/deactivate operations. Shared projections and nested
  day/slot/break creation live in `flexible-plan-record.ts`; preview calculations
  and query/clone/preview validation have separate owning-module files.
- Weekly and recurring writes use `schedule-transaction.ts`. Only an edit excludes
  itself when checking active overlap; a clone must include its source. Check
  actual activation/displacement permissions while holding the transaction lock.
- Keep displacement audits in the same transaction. Clone audit entity IDs must
  identify the created destination, retaining source context in the before data.
- Preview is advisory and must validate draft cycles with save rules. Its date
  horizon is inclusive and appointment counts use business-local boundaries.
  It does not authorize or perform appointment cancellation/rescheduling.


## Appointment service ownership (R2(d), batch 9)

- List/create and availability rules live in `modules/appointments/appointment-service.ts`.
  Use shared projections/serialization from `appointment-record.ts`; detail adds
  service price without changing the list contract. Routes retain parsing and
  existing Appointments/Services gates.
- Date filters are business calendar dates. Validate real ordered dates, convert
  through the tenant timezone and use an exclusive next-day upper bound. Keep
  paged database queries and a deterministic ID tie-breaker.
- Standalone create uses the shared Workforce scheduling transaction. Supply its
  transaction client to availability checks; never leave the transaction connection
  for those reads. Preview is advisory and must validate excluded record ownership.
- Appointment edit/cancel/bulk resolution now participate too. Do not assume the
  lock covers order writes, leave approval or staff-mode changes until those paths
  explicitly participate.


## Appointment mutation ownership (R2(d), batch 10)

- Use `modules/appointments/appointment-mutations.ts` for detail/edit/cancel/bulk
  resolution. Keep current-row permission checks, conflict checks, conditional
  writes and audits inside the scheduling transaction. Use the caller's database
  connection for Services policy and Workforce availability reads.
- Reactivation is a scheduling action even if only status changed. Recheck working
  hours and staff/customer overlap. Preserve saved duration on a move unless the
  selected service changes; bulk moves retain exact relative offsets.
- Bulk selections are bounded to 100 IDs and reject missing/foreign records as a
  whole. Validate proposed slots against each other as well as existing bookings.
  Unchanged selected rows must not be excluded from conflict checks.
- Mutation audits are transactional. Count/audit only changed bulk rows and keep
  cancellation idempotent. Order synchronization and nonparticipating writer races
  remain tracked work, not guarantees supplied by the appointment lock alone.


## Booking order creation ownership (R2(d), batch 11)

- Order list/create live in `modules/appointments/order-service.ts`. Keep the route
  as a parser/response adapter and reuse projections and the pricing resolver.
- Resolve confirmed scheduling suggestions outside the write lock; re-resolve all
  authoritative inputs on the scheduling transaction client and recheck the proposed
  slots inside it. Never run the multi-day suggestion search inside this transaction.
- Persist order lines, appointments, stock and create audit together. Do not add a
  second post-commit wrapper audit. Convert known validation/stock conflicts into
  business errors; let unexpected database failures produce the shared safe 500.
- Shared stock deductions use a conditional balance predicate and stable product
  write order. All callers must keep movements and source records in the same
  transaction. Do not replace this with a read/check/unconditional decrement.
- Order editing and other nonparticipating writers are tracked separately; a locked
  create does not establish end-to-end consistency with those paths.


## Order edit ownership (R2(d), batch 12)

- Detail/edit belong to `modules/appointments/order-mutations.ts`. Preserve saved
  line and appointment IDs. Saved line IDs must belong to the scoped order and be
  unique; omit temporary browser IDs for new rows. Use shared line projections.
- Never delete a line with appointment history or delete/recreate appointments on
  ordinary saves. Retain terminal appointment states and block replacement of
  started/completed/no-show scheduling details. Do not infer whole-order status or
  product restocking from one appointment's cancellation.
- Use the shared scheduling transaction for final coupon/availability checks,
  status/stock changes and strict edit audits. Check archive permission both before
  preflight and against the locked current status. Treat changed preflight
  snapshots as conflicts. Repeated status-only commands make no additional writes.
- Metadata/status-only edits preserve saved prices and durations. Repricing is an
  explicit financial edit. Historical/orphan repair is a release reconciliation
  task, not a heuristic in a runtime editor.
- Booking forms convert tenant wall time with the shared business-time helpers.
  Never combine a saved business date with browser-local clock getters. Keep
  invalid partial-input handling safe and expose the timezone beside time input.

- Appointment coupons live in `modules/appointments/coupon-service.ts`; coupon mutations
  and order coupon use share the tenant scheduling transaction. Preserve PATCH
  omissions and validate merged date/discount rules. Save coupon audits atomically;
  never rename used codes or delete referenced coupon history. Count usage from
  non-canceled tenant orders with database aggregates, excluding the edited order.
- Appointment invoice delivery/rendering lives in `modules/appointments/invoice-*`.
  Export and email share saved order prices, product/service lines and tenant time.
  Email additionally requires edit permission; delivery auditing is best effort after
  SMTP succeeds because the external send cannot participate in a database rollback.

## Booking taxes and time (R2(d), batch 14)

- An explicit zero unit price is a quoted free item. Do not replace it with the catalog
  price. Omitted tax IDs use catalog defaults; an empty list means no tax. Validate
  all resolved tax IDs within the tenant and reject unavailable selections.
- Preserve inclusive gross amounts when no coupon changes their net base; reconcile
  tax breakdown cents to line tax totals. Keep database Int amount limits explicit.
- Scheduling/status-only resolution can use the order's own saved tax definitions;
  financial edits resolve current active taxes. Never accept client tax snapshots.
- Use `modules/appointments/order-time.ts` for consistent business date/time/instant
  validation and partial scheduling edits. Return only time fields from time merging,
  so unrelated PATCH fields cannot be overwritten. Preserve metadata-only history.


## Booking pricing previews (R2(d), batch 15)

- `POST /api/appointments/orders/preview` is a read-only Appointments operation.
  Resolve current prices/coupons with the same owning-module resolver as saving;
  do not duplicate coupon/tax arithmetic in browser components. Require the same
  catalog/module permissions for financial changes. Validate the tenant-owned
  order before excluding its existing coupon usage.
- Previewing must not reserve slots, consume stock/coupons, create audits, send mail
  or acquire the scheduling write lock. Saving still revalidates in its transaction.
  Unchanged financial inputs use saved snapshots, even if catalog taxes change.
- Preview and save share form payload construction. Debounce requests, cancel obsolete
  requests, hide obsolete totals and prevent saving until the current preview succeeds.
  Network/validation failures are explicit; do not fall back to zero or stale totals.
- Display the net subtotal after line discounts as total minus tax plus coupon
  discount. Line discounts are informational (already included); subtract coupons
  and add tax once. This reconciles mixed inclusive/exclusive saved orders without
  rewriting history. Invoice rates are saved quoted unit prices; mark inclusive
  items instead of subtracting discounted line tax from their original unit prices.

## Scheduling and transaction completion (R2(d), batch 16)

- Reject adapter queries after transaction completion begins. Prisma may continue
  a nested query chain after an interactive timeout queues rollback; it must never
  run outside its transaction-local tenant scope or use a released connection.
- Write flexible plans with parent-first bulk inserts per hierarchy level, inside
  the existing transaction. Keep RLS, ordering and replacement rollback intact.
- Leave review/cancel/revoke and bulk review share the booking scheduling lock.
  Recheck current status and record scope after acquiring it; approve only after
  checking conflicts using tenant-calendar day boundaries. Use the transaction
  client for permission reads, history and strict audits. Notify after commit.
- Known transition errors use BusinessError; unexpected database/audit failures
  must use the common safe server response. Staff-mode writers and plan-change
  history/booking effects remain tracked follow-ups, not guarantees of this batch.

## Staff scheduling-mode changes (R2(d), batch 17)

- User edits acquire the scheduling transaction before user-security tenant row
  locks. Delegate mode validation/write/audit to `staff-scheduling-mode.ts` and
  use its transaction client. Recheck role/module access after waiting.
- Evaluate current/future plan cutoffs using the tenant's calendar day and Monday,
  keeping database DATE values as UTC calendar dates. Do not delete old plans or
  rewrite historical roster snapshots when changing mode.
- Block mode changes until active/future bookings are resolved explicitly through
  Appointments, including overdue appointments still in progress. Keep conflict
  responses free of customer details. An unchanged mode needs no additional module
  activation or audit. Return freshly saved profile/eligibility details after edits.

## Flexible availability and history (R2(d), batch 18)

- Use `loadWorkingTime` for live booking checks and plan-booking guards. Flexible
  timing selection reuses history's private canonical SQL helper; do not derive
  integrity hours from ordinary source queries. Keep approved leave above the
  working-time projection and overrides above Flexible/Standard sources. Explicit
  off days suppress fallback; empty non-off days retain the existing fallback.
- Recurring cycles start at validFrom, using UTC calendar-date arithmetic. Deduct
  breaks with the shared working segments. Keep the existing Flexible history
  label/source; insert-missing captures must never rewrite saved snapshots. An
  explicit replace operation remains limited to its authorized affected dates.


## Standard availability and history (R2(d), batch 19)

- Use loadStandardAvailability for live booking checks and Standard history. Verify
  profile ownership before applying the tenant default; range-load assignments and
  schedules, never query per staff/date. Cache each schedule's rotation once per
  range. Flexible-only history must not load Standard schedules.
- Use standard-schedule.ts for authorized configuration previews. Live roster
  display uses the protected roster read boundary; booking checks use protected
  working time. Rotation is
  anchored to schedule.startDate; assignment dates only bound applicability. Use
  the default on unassigned dates, including gaps, but never on an assigned off day.
  UTC DATE arithmetic keeps cycles independent of server timezone/DST. Convert
  browser calendar dates by their displayed date keys before calling these helpers.
- Secondary week-off rules with an empty week list mean all weeks, matching schedule
  save normalization. Use stable latest-start/ID assignment precedence. Share
  workingSegments for live checks, paid minutes and roster display; clip breaks and
  subtract overlapping pauses once. Keep leave/override precedence and preserve
  existing history snapshots during insert-missing captures.


## Flexible plan mutations (R2(d), batch 20)

- Use flexiblePlanTransaction for weekly/recurring writes. After acquiring the
  scheduling lock, reread role, tenant status, module activation and permissions;
  use the refreshed actor for displacement/status-transition authorization.
- Compare effective Flexible availability before/after changes with
  protectFlexiblePlanBookings. Reject newly invalid active/future appointments
  with 409; never silently move/cancel them. Include overdue in-progress work and
  bookings outside a replacement's range when it retires another pattern. The
  preview horizon is advisory only and must not cap mutation safeguards.
- Page candidate appointments, batch plan/leave/override reads, preserve higher
  priority sources, and return conflicts without customer details. Pre-existing
  unrelated conflicts must not block compatible changes or inactive drafts.
- Save strict before/after audits with the plan write. The API wrapper must not
  duplicate these snapshots/audits. Repeated deletion/deactivation is a no-op.
  Do not rewrite historical roster snapshots incidentally; explicit historical
  plan corrections remain a separately scoped follow-up.


## Shared plan safeguards (R2(d), batch 21)

- `planTransaction`, `auditPlan` and `protectPlanBookings` are the shared helpers
  for Standard schedules, assignment endings, shift templates and Flexible plans.
  They replace the flexible-only helper names from batch 20; no alternate runtime
  path remains. Recheck module/role/permissions under the common scheduling lock.
- Schedule mutations protect the union of previous and new assigned staff; any
  default change protects all Standard staff in the tenant. Assignment endings
  require archive permission. Schedule saves recheck template-read permission.
- Shared template changes must check both Standard schedules and overrides used by
  either scheduling mode. Compare actual effective availability, including breaks,
  leave and override precedence. Do not suppress already-assigned hours just
  because a template is inactive; deactivation affects normal template selection.
- Candidate booking reads use scoped keyset pages; source reads are batched and
  use the existing Standard/Flexible resolvers. Never return customer details in
  a plan conflict. Protect valid bookings only; unchanged invalid bookings do not
  block repairs. Do not move or cancel bookings implicitly.
- Capture missing old roster history before replacing schedule/template definitions;
  preserve saved snapshots. Template deletion checks schedules, overrides and saved
  history inside the transaction. Referenced templates can be deactivated instead.
- Main and default-displacement audits must commit with the write. Services own
  snapshots/audits for templates, schedules and assignments; the API wrapper must
  not duplicate them. Repeating the same assignment end date produces no new audit.
- Daily override/slot mutation guards, explicit historical corrections and reverse
  appointment/order synchronization remain separately tracked work.

## Daily roster mutations (R2(d), batch 22)

- Overrides and daily Flexible slots use `rosterMutation` / `planTransaction` for
  saves and deletes. Recheck role, tenant/module activation and permissions after
  acquiring the common scheduling lock. Template references require fresh read
  permission; slot saves recheck Flexible mode after waiting.
- Use `protectPlanBookings` with the affected dates. It limits candidate reads by
  a padded UTC range, then filters exact tenant dates and compares shared effective
  availability. Overrides apply to either mode; daily slots affect Flexible mode
  only. Respect weekly/recurring/override/leave precedence on both sides.
- Protect valid future scheduled/confirmed and all in-progress bookings, including
  overdue work. Compatible fallback and edits beneath a higher-priority source
  are allowed. Pre-existing invalid records must not block unrelated repairs.
- Throw `PlanBookingConflict` inside the transaction so tentative writes roll back.
  Only afterward may the roster helper resolve its internal IDs into the existing
  conflict-response shape. Recheck Appointments disclosure access and load details
  only when authorized, in batches. Other plan APIs expose only the safe message.
- Save before/after audit snapshots with the roster/history write. Services own
  these audits; the API wrapper must not duplicate them. Empty deletions and fully
  skipped ranges do not emit mutation audits. Past daily corrections keep their
  established replace-only-affected-dates behavior; skipped dates remain untouched.
- These endpoints never resolve bookings implicitly. The user's separate explicit
  resolution action still goes through Appointments and its own access checks.

## Historical Flexible plan changes (R2(d), batch 23)

- Before mutating an existing weekly plan or active recurring pattern, call
  `captureFlexiblePlanHistory` inside the scheduling transaction, while the old
  effective sources still exist. Capture the old validity range, not only new dates;
  active replacement/clone displacement includes the entire displaced range.
- Capture only tenant-scoped Flexible staff and past dates through tenant yesterday.
  Merge overlapping/adjacent ranges, preserve gaps and bound source reads/inserts
  to 366 dates per batch. Use insert-missing so saved snapshots remain immutable.
  Drafts and currently dormant Standard-mode plans do not create snapshots here.
  Creating a new backdated plan may populate missing history, never overwrite it.
- Deliberate historical corrections continue through daily override/slot and leave
  workflows. Replace only selected dates, preserving source precedence, booking
  safeguards and strict atomic audit. A failed capture, guard or audit rolls back
  both plan changes and newly captured history.
- Past roster display must use saved bounds and paid minutes. Do not reinterpret
  history using current template hours/breaks. Exact historical break layout is not
  stored; do not invent it. Current/future periods continue using live segments.

## Appointment/order synchronization (R2(d), batch 24)

- All appointment/order create and edit writers, cancellation and bulk resolution
  use `appointmentTransaction`. Recheck active user/tenant, role, module and
  action permissions after the shared scheduling lock; pass the fresh actor to
  catalog/inventory and status-transition checks. Standalone creation audits must
  commit in the same transaction as the appointment.
- Call `synchronizeAppointmentOrders` for changed linked appointments before
  committing single/bulk mutations. Scope parent/line reads to the tenant and
  affected line IDs; detect ambiguous links with at most two linked IDs per line.
  Keep API batches bounded to 100 selected appointments. Unlinked changes skip
  order reads. Do not introduce per-appointment parent lookup queries.
- Staff/time edits update only linked service-line scheduling fields and saved
  duration. The header reflects the earliest retained service-line start, including
  historical lines, and the tenant-local date. Never implicitly move siblings.
  An unchanged service ID must preserve quantity-based/saved duration.
- Linked customer/service changes go through the order editor. Reject replacement
  of started/completed/no-show schedules and activation under an unconfirmed order.
  Fail closed on missing/foreign/ambiguous links; do not silently repair records.
- Appointment cancellation/completion does not infer order status or mutate
  financial snapshots, coupon usage or stock. Those require explicit order actions.
  Touch the parent revision for changed linked appointment statuses and write
  `appointments.order.appointments_updated` with before/after schedules and linked
  appointment snapshots. Appointment and order audits must roll back together.

## R2 completion review

- Coupon writers use `appointmentTransaction` with the `appointmentCoupons`
  resource. Keep coupon permissions separate from booking permissions, and use
  the refreshed actor for archive/status and catalog-reference checks after waiting.
- Operational API routes remain HTTP adapters; owning modules contain database and
  business rules. The architecture suite rejects direct database access in these
  adapters and operational modules importing route implementations.
- Database fixtures for CRM core and imports use `TenantPgAdapter` with explicit
  tenant or local-root scope, matching runtime transaction-local RLS. Do not model
  application isolation only through persistent connection options in new tests.
- R2 local completion does not change the R5 release gates. Historical migration
  fixtures requiring older schemas remain explicit pending checks, never passes.

## Custom-field ownership (R3(a))

- Register code-owned resources in `application/custom-fields/resources.ts`.
  Shared scopes must use the same owning module and context policy. Do not accept
  table names or executable providers from tenant configuration.
- Resource context policies validate form and definition requests inside the
  caller's transaction. CRM owns team/membership checks; Real Estate owns project
  context restrictions. Enforce module dependencies before loading definitions.
- Supply explicit batched record-context queries from the owning module for
  exports. Never infer a domain table name from the field-value table name, or
  fetch context once per row. Call only for already-authorized records.
- Reuse `components/erp/custom-field-control.tsx` for typed field inputs. Preserve
  saved labels/options and required cohorts; cosmetic refactors must not change
  field identities, types, stored values, audit identities or historical snapshots.

## Tenant terminology (R3(b))

- Modules contribute code-owned term definitions to `application/terminology`.
  The platform owns validation, resolution and persistence; it never imports
  business catalogs. Only allowlisted keys can be changed by tenant administrators.
- Read labels as a tenant snapshot and reuse the map; never query configuration
  per record or keep an unversioned global cache. Module dependencies gate results.
- Saves share the tenant lock with module settings and use ReadCommitted so access
  is checked against fresh data after waiting. Compare the configuration version,
  reject collisions against effective defaults and fixed controls, and commit
  overrides, version and the required audit together. Reset preserves audit history.
- Labels never change keys, permissions, types, mandatory integrity constraints,
  import identity or historical document snapshots. Consumer integrations must
  preserve their contextual default wording and explicitly document coverage.
- Screen consumers use `useTerminology()` with an explicit semantic key, exact
  contextual fallback and optional `{label}` template. Never perform global text
  replacement or use configured text as routing, access or form identity.
- Configurable accordion/summary titles must have a stable `sectionKey` matching
  the form initial section. Changing labels must preserve drafts and open sections.
- Reuse the protected-layout provider; do not fetch terminology in each widget or
  row. Keep fixed admin configuration labels discoverable for resetting overrides.
- Custom import captions keep the literal field name separate from its code-owned
  scope metadata. Resolve scope wording at presentation time; never interpolate
  user field names as templates or rename CSV codes, mappings or stored errors.
- Annotate record-name errors with code-owned TermText metadata. Keep canonical
  messages/status and Zod paths unchanged; resolve presentation only after the
  failed transaction rolls back. Never replace substrings in arbitrary errors,
  stored audit text or correction rows. Presentation failure retains the original.
- Async client fallback errors use useTerminologyReader when a changing resolver
  would restart record-loading effects. Rendered labels use useTerminology;
  label changes must not refetch records or overwrite unsaved drafts.

## Industry view composition (R4)

- Shared WorkList accepts code-owned extension query text, guidance and action
  visibility. Owning modules construct industry filters and gate mounting by
  activation/access. The server validates query fields and scope independently;
  never treat a hidden action or supplied query as authorization.
- Use stable serialized filters for list effects; terminology changes must not
  refetch records. Key embedded lists by context when changing it should reset
  pagination. Reuse the shared list rather than copying filters or table markup.
- Sales Documents renders label/value context supplied by its provider without
  assuming an industry. Existing saved context and content remain visible from
  immutable snapshots even when the addon is disabled; new context obeys activation.
- Shared sales lists serialize extension filters through useCrmExtensionFilterQuery;
  export requests must reuse the same query. The owning module interprets industry
  URL references; application composition passes them to generic editors.
- Keep module refreshes atomic without unmounting unchanged authorized views.
  Initial loading and failed/revoked access remain guarded. Never rely on a cached
  UI permission for a write; enforce current activation/access in the server.
- Editor load callbacks depend on the stable extension load function. Unrelated
  optional panels must not trigger a record reload or overwrite a draft.
- Custom-field resources supply code-owned scope labels and context capabilities.
  Return presentation only for available resources; resolve terminology in the UI.
  Never infer an industry's rules from scope identifiers in shared controls.
- Shared CSV controls require an explicit access requirement. Owning screens
  compose report and record permissions; never derive authorization from URL text.
  Server exports independently check permissions and apply the same filters.
- Preset definitions and business queries belong to their owning modules;
  application code composes catalogs. Keep stable preset/item identities when
  moving code so existing configuration is not duplicated or overwritten.
- Project import choices require project-read permission before catalog queries.
  New/changed project selections enforce the same permission on the server.
  Linked context on an accessible CRM record remains evidence, not browse access.

## Release reconciliation

- R10 source/history checks and the isolated encrypted recovery runner are
  documented in `docs/RELEASE_READINESS_R10.md`. Keep their source manifest separate
  from historical R5 evidence. Synthetic recovery never certifies pilot data,
  hosted history or release approval; retain the copied-client access comparison.
- Use the reviewed industry-release manifest and local-only snapshot tooling for
  R5 rehearsal. Never regenerate checksums or mark failed migrations applied to
  silence a discrepancy. Compare actual target history and baseline schema first.
- Keep reconciliation consistent and read-only; persist aggregate fingerprints,
  not customer rows. Test release SQL on isolated fixtures, and distinguish those
  results from a restored-client upgrade. Full runtime RLS, assets, grants and
  protected backup/restore checks remain separate mandatory release gates.
- Reconciliation identities may use primary keys or non-null, immediate unique
  index keys covering every row. Reject nullable/partial/expression/deferred keys.
  Order identity JSON using the `C` collation; bump snapshot format when changing
  fingerprint ordering so old and new evidence cannot be silently mixed.
