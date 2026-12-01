# Contact related records — P13S

The contact's **Related records** tab provides paginated navigation to enquiries,
opportunities, saved quotation revisions, sales orders, receivables, payments and
issued documents/receipts. Business accounts and activities retain their existing
tabs. Opening a contact does not fetch related lists; selecting a record type
loads only that list. No aggregate counts for other sections are fetched.

## Identity and authorization

- The API first checks current CRM activation, Contacts Read, contact scope and
  native office/RLS eligibility. A contact is not an access grant to its sales.
- Available sections require their own current permissions and enabled modules.
  Each list and its total use the owning resource's existing record scope,
  including Restricted visibility, explicit shares, teams and office boundaries.
- Opportunities include the primary contact and explicit participant references.
  Quotation versions and orders match saved PERSON references in their immutable
  participant snapshots, including additional customers and representatives.
  Never match by name/email or substitute a later opportunity customer. A
  quotation row opens its exact saved revision.
- Collections inherit the accepted order relationship and their existing
  financial permissions. Receivables list only opened accounts. Payment rows
  retain posted/reversed status. These are navigation lists, not a balance report.
- Documents first list eligible source orders; receipts first list eligible
  source payments. **View documents** delegates to the owning document service,
  retaining provider-specific authorization and its normal ten-row pagination.
  Source counts represent orders/payments, not document counts. Open a document's
  source to use existing preview/download/reversal controls. The navigation API
  returns no archive paths, signed storage URLs or PDF bytes.

## UI and changes

Record type, source and pagination are URL state. Switching type/source resets
paging; browser Back restores the previous contact list. Failed/revoked reads
clear the previous data. Tables scroll within their container on narrow screens.
The implementation belongs in application composition; the CRM UI imports no
financial or industry service. Document services are loaded only when needed.

No schema migration, data backfill, call relinking, assignment, permission grant,
template publication or PDF regeneration is part of this change. Contact-only
calls remain unchanged and can still be viewed under Activities.

## Verification

`node scripts/test-sales-orders.cjs --contact-related --browser` uses the guarded
disposable local database. Integration checks cover tenant/contact authorization,
scoped counts and pagination, module/permission revocation, Restricted records,
explicit shares, office boundaries, additional participants, saved revisions and
document source isolation. The browser check covers lazy loading, paging, detail
navigation/Back, record-type changes, API guards and desktop/mobile containment.
Inspect the generated screenshots before claiming visual verification.
