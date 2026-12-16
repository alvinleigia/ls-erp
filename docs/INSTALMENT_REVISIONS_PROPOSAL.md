# Proposed instalment revisions

Decision for review, 16 December 2026. This document describes proposed behaviour. No change to live records or application behaviour is part of this review.

## Decision

Use one **Revise instalments** action for splitting, combining and redistributing the outstanding sale consideration on one order. A change from six instalments to four and a change in the amounts across six instalments use the same checks. A single overdue date correction still uses **Manage dates**. Record a customer's promise with **Expected payment**. A different number of actual payments alone requires no schedule change.

Keep three things separately visible on the order. Show the accepted terms, the currently approved collection schedule and the actual payments with their allocations. Keep the schedule and payment history independently exportable. A collection revision cannot change the sale price, property allocation, currency, tax treatment, customers or agreed extras.

## Evidence and limits of the comparison

| Source | What the product supports | Design implication |
| --- | --- | --- |
| [SAP S/4HANA, Edit Installment Plan](https://help.sap.com/docs/SAP_S4HANA_CLOUD/cdccca8e03d74101a0135863bc522b49/760dc5536a51204be10000000a174cb4.html) | Adds and removes instalments, changes unpaid amounts and dates, and enforces agreement with the underlying receivable total. | Closest direct precedent for both requested changes. |
| [SAP ERP, approval workflow](https://help.sap.com/docs/SAP_ERP_SPV/e8497383bec444069418aba9a1f578de/7ae42c53d8be4767a94dcd10f7a6119a.html) | Changing an approved plan produces a replacement plan in this workflow. | Preserve each version and the decision that authorised it. |
| [Dynamics 365 Finance](https://learn.microsoft.com/en-us/dynamics365/finance/accounts-payable/payment-invoice-journal#merge-a-payment-schedule) | With the feature enabled, users can merge open customer or vendor transactions from one schedule and retain the primary due date. | Limit changes to one schedule. Require review of the new due date. |
| [Oracle NetSuite, sales custom transactions](https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/subsect_157918901684.html) | Allows manual instalment amounts and blocks saving if the plan total differs from the amount owed. | Offer exact amounts, a running difference and an explicit balance row. |
| [Salesforce Revenue Cloud Billing](https://help.salesforce.com/s/articleView?id=ind.billing_milestone_plans.htm&language=en_US&type=5) | When amendment support is enabled, recalculates milestone amounts and dates from the amendment start. | Use an effective date and preserve completed milestones. |
| [Odoo](https://www.odoo.com/documentation/19.0/applications/finance/accounting/customer_invoices/payment_terms.html) and [Zoho Books India](https://www.zoho.com/in/books/help/customer-portal/) | Odoo tracks each payment term due date separately. Zoho can allow a buyer to make a partial payment. | A receipt and a scheduled obligation have different purposes. These sources do not establish unrestricted editing of posted plans. |
| [Farvision, India](https://www.farvisionerp.com/farvision-module-crm-care?id=79&layout=edit) | Describes calendar, certified construction milestone and hybrid payment plans. | Keep milestone conditions attached through a change. A forecast date alone must not trigger a construction-linked demand. |

For applicable Indian projects, [RERA section 13(2)](https://www.indiacode.nic.in/bitstream/123456789/19164/1/real_estate_act_2016.pdf#page=14) places payment dates and payment manner in the agreement for sale. Check the signed agreement and approved changes. Internal approval alone cannot establish what the buyer agreed. Refer any necessary amendment formalities to the developer's legal team.

## What the user should see

1. On a draft quotation, support **Percentage** or **Exact amount** for the schedule. Continue to support existing percentage templates. Offer equal splits, manual amounts and a final balance row. Show the basis, including which charges form part of consideration.
2. At **Open receivables**, default to the accepted plan. For historical onboarding, offer **Use verified historical schedule** with exact amounts, dates and a source reference. Preserve the original and display any differences. A disputed or incorrect accepted agreement needs review before activation.
3. For an open schedule, select the affected instalments and choose **Revise instalments**. Display original amount, paid, unpaid, due date and condition. Only the selected unpaid amounts are available to redistribute. Leave all other rows unchanged.
4. Enter replacement rows with labels, amounts, dates or conditions. Show the before and after counts, affected outstanding amount, difference, change in overdue amount and affected demands. Require a reason, effective date, evidence reference and approval. Show percentages of the selected outstanding pool explicitly when distributing by percentage.
5. Keep the old plan active until approval. Support rejection and withdrawal. Use a dedicated permission within existing order access, configurable separate approval and a second reviewer for overdue deferrals or changes affecting issued demands. Preserve who proposed and approved each change and when. Confirm buyer agreement where applicable.
6. Activate atomically. Keep the original quote and earlier plans readable. Offer a revised schedule for review. Sending a customer communication remains a separate authorised step.

## Cases and safeguards

| Situation | Proposed treatment |
| --- | --- |
| Unpaid | Split one into many, merge many into one, or redistribute across selected lines. Require positive replacement amounts and exact equality with the selected outstanding sum. |
| Partially paid | Retain the original paid allocation. Carry only the unpaid portion into the new plan. For ₹2,00,000 with ₹80,000 paid, a split into ₹50,000 and ₹70,000 preserves the ₹80,000 payment. |
| Fully paid, cancelled or closed | Exclude settled rows. Block restructuring a cancelled or closed order or a zero balance. Use the existing payment correction process for an incorrect receipt. |
| Partial, early, combined or multiple payments | Keep each real transaction once, including transactions on the same date. Allocate across the appropriate lines. Do not create a plan revision solely to mirror payments. Reject excess over the eligible balance until a separate advance workflow is available. |
| Price change, waiver, cancellation, statutory charges or tax | Route to the respective commercial or financial process. Keep each extra separate. Never use restructuring to transfer amounts between categories, orders or currencies. |
| Overdue or milestone-linked | Preserve the original due date and past ageing. Show deferrals separately. Do not silently waive existing interest. Require explicit treatment of differing milestones. Do not merge across incompatible conditions without an authorised replacement condition. |
| Demand or invoice already issued | Preserve issued documents. Supersede affected demands for collection and stop obsolete reminders before a replacement. Recheck draft documents and scheduled jobs. Block changes affecting invoiced obligations until invoice terms and any required adjustment are reconciled. |
| Receipt reversed after a revision | Keep the reversal linked to its original allocation. Restore the reversed balance once against its source obligation, flag it for due-date review and prevent duplicate collection. Retain the rest of the revised schedule. |
| Historical opening, backdating and reports | Keep the actual effective date separate from when the change was recorded. Avoid retroactive changes to closed reporting periods. Suspend outbound reminders during cutover until receipts and balances reconcile. |
| Repeated revisions and concurrent activity | Link each replacement to its predecessors. Reject stale approvals after a payment, reversal, date change, charge confirmation or competing revision. Retrying a successful save must return the same revision. |

## Implementation and testing order

- The current quotation uses percentages to four decimal places and up to 30 instalments. At ₹19,11,000, 5.2329% gives ₹1,00,000.72. Exact currency amounts are essential. Reuse integer minor-unit calculations. Validate percentage totals at 100% and amount totals in the order currency. Show any rounding remainder before approval.
- Current schedule lines and receipt allocations are immutable. The database limits line positions to 0–59, including extras. Preserve existing IDs. Use separate revision records with source-to-replacement allocations and one effective schedule for collection. Do not append replacement rows to the existing collectible list or consume slots needed for later confirmation of extras. Validate active line limits separately from the length of history.
- First deliver exact amounts and verified opening. Then deliver live revisions for unpaid lines. Enable partially paid restructuring only after reversal and historical reporting tests pass. Start with consideration only. Block ambiguous legacy lines until their category is verified.
- Reconcile the sum of posted consideration allocations plus active consideration outstanding to accepted consideration after each change. Verify selected source balances are transferred exactly once. Test payments across several rows, duplicate labels, same-day payments, partial reversals of the overall balance, zero and excess amounts, currency precision, dates, repeated changes and simultaneous approvals.
- Compare order balances, receipts, demands, reminder queues, ageing, reports and customer-facing PDFs before and after. Confirm prior archived PDFs and historical reports remain reproducible. Check role, tenant, company, office and record-level access. Test rollback and old schedules without backfilling any tenant.

## Historical example

The legacy schedule has two booking rows and two final rows totalling ₹19,11,000. The legacy receipts show ₹1,00,000 on 6 February 2026, ₹4,00,000 on 10 February and separate amounts of ₹10,00,000 and ₹4,11,000 on 16 February. The ERP quotation has six instalments. Check the signed plan and payment evidence before opening or posting. If six instalments were agreed, retain six and apply four verified transactions to sale consideration. If four were agreed, use the verified four-row plan after resolving the discrepancy. Keep extras outside that reconciliation.
