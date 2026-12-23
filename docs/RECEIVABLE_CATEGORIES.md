# Receivable categories

## Opening a schedule

In **Sales Orders → Payments → Open receivables**, review both the date and category on each line. The accepted quotation determines which amounts form the consideration. Included charges stay within that amount. For an order without instalments, the order consideration is one line.

Choose the correct category for each separate charge. The default is **Additional charges**. The other choices are **Statutory charges**, **Maintenance**, **Taxes**, **Deposits** and **Other charges**. Review these choices against the accepted agreement before confirming. The category and original due date are preserved. Authorised managers can revise the due date on an outstanding line. A blank date excludes a line from overdue totals and payment demands. A previously unpriced charge gets its category when the positive amount is confirmed. A zero confirmation adds no line.

The category describes a receivable owed to the issuing business. It does not change the agreement, calculate tax, post a ledger entry or record an external payment to an authority. Reconcile any direct payments and the actual agreed amounts before opening a schedule. Never enter a payment to a third party as money received by the company.

## Provisional charges

When opening receivables, a manager or administrator with record-level creation access can mark a separately priced extra as a **Provisional estimate**. Use this only when the agreed terms allow the amount to change. Verify the charge name and basis with the customer first. An incorrect accepted quotation needs a commercial review before opening receivables.

- Keep fixed extras selected for collection. Leave the due date blank if the price is agreed and only the timing is unknown.
- Flag a priced extra as provisional if the amount is still an estimate. Select its category, enter a reason and check the excluded amount against the confirmed total. This decision and category are fixed at opening.
- Keep unpriced extras as **To be confirmed**. No estimate is required.
- Review estimates under **Charges to be confirmed**. **Revise estimate** records the amount, reason, user and time. Estimates cannot be allocated, demanded, counted as overdue or paid. Use the all-categories view to see orders awaiting confirmation.
- **Confirm amount** records the approved amount once and creates a collectible line for a positive amount. Enter zero only when no charge is owed. An approved amount can differ from the estimate. The history and original order stay intact. No statutory rates are inferred.
- Receivables do not rewrite the accepted quotation, commercial invoices or issued documents. Invoice creation and posting require each provisional extra to be confirmed and match its original price. Resolve any mismatch through commercial review. The existing restriction on invoicing orders with unpriced quotation charges still applies.

Existing open schedules keep their current amounts. This workflow cannot convert an already opened fixed line to an estimate or reprice a confirmed or paid line.

## Instalment schedules

Use **Schedule basis → Exact amount** on a quotation with instalments for a fixed-price schedule. The consideration excludes separately priced extras. Enter each amount in the quotation currency. **Split equally** distributes any rounding remainder in currency units and **Fill last balance** assigns the exact remainder to the last row. Percentage plans still require 100%. Review amounts after changing the sale price or switching modes.

At opening, leave the accepted schedule selected unless a verified historical schedule applies. For a historical opening, choose **Use verified historical schedule**, compare the accepted rows, enter each actual obligation, its due date or condition, the agreement date, the source reference and a reason. Confirming activates the opening immediately and preserves both versions. Verify the agreement first. Different numbers of receipts and instalments alone do not justify a revision.

For a confirmed order with open receivables, go to **Payments → Schedule → Revise instalments**.

1. Select the unpaid or partially paid consideration lines to replace. Only their outstanding balances move. Extras, fully paid lines, unclassified legacy lines and other orders are excluded.
2. Enter one row to merge, multiple rows to split, or the same number with different amounts. Check the difference is zero. Percentages here apply to the selected outstanding balance. For a milestone contingent on completion, leave the date blank and record the condition. Use **Manage dates** to set a date once the milestone is due. A date makes a line eligible for demands on that date.
3. Record the agreement date, verified agreement reference and reason. This date records the agreement and does not backdate transactions or alter a previous report. Future agreements cannot be activated early.
4. Submit, then review the pending proposal and record the decision. The schedule stays in force until approval. A manager or administrator with scoped receivables creation access can propose. Approval, rejection and historical opening also require **Order receivables → Approve** and the corresponding record scope. Existing staff profiles receive no new grants automatically. A separate approver is required for overdue lines, an issued payment demand or an explicit request. The author can withdraw an unresolved proposal.
5. If the order balance, dates or demand changed, prepare a fresh proposal. Draft and posted invoices block changes. The new schedule applies to future collections and ageing. Review existing manually created activities separately. Old demands remain available as historical copies. Prepare a replacement from current unpaid dues before further collection. No messages are sent automatically.
6. Reversal restores a payment against its original allocation. Check the date of any row flagged for review before collecting it again. A previously transferred balance stays on the replacement schedule. Review a past revision by expanding its history on the schedule.

## Changing dates

On the order, open **Payments → Schedule → Manage dates**. This requires an administrator or manager with permission to create receivables on that order. Choose the action that matches the customer's agreement.

- **Reschedule due date** sets a missing due date or revises the date for the remaining balance. Ageing, new demands and future automatic allocations use the approved date. A scheduled line cannot be made undated.
- **Expected payment** records or clears a promise. New collection follow-ups suggest the earliest expected date on outstanding lines, or today if that date has passed. Review the date before saving. Existing activities, due dates and amounts stay unchanged. No messages are sent.

Enter a reason for each change. Date history shows the previous and new dates, user, time and reason. Fully paid lines and cancelled orders cannot be rescheduled. To correct an actual payment, use the payment correction process. Original schedule lines, accepted terms, posted allocations and issued PDFs remain intact. If the balance changes while editing, refresh and review before trying again.

## Recording money already received

1. Use the actual payment date, method and reference. Check prior receipts to avoid duplicates. A legacy due date alone does not establish when money was received.
2. Choose **Payment towards**. The default applies money across all open lines by earliest due date, with undated lines last. A named category uses the same ordering inside that category only. Any excess rejects the whole payment. Choose **Specific instalments or charges** for a single transaction that spans categories. The allocations must sum to the receipt amount.
3. Check the category balances and the combined balance. Issuing a PDF remains a separate action. Reversals restore the affected line balances.

For example, if the developer confirms four historical payments against the sale price, enter each payment once under **Sale consideration**. Payment count can differ from instalment count. Check that the consideration balance reaches zero and other charges are unaffected.

## Viewing payment history

Payment history opens with posted payments, including any awaiting correction. Expand a row marked **Correction history** to see the previous details and reason. Select **Show historical entries** to include replaced, reversed and refunded entries and their original receipt documents. The count beside the checkbox is the number of historical entries across all pages. Switching views resets pagination to the first page and leaves all balances unchanged.

## Correcting a posted payment

Open **Payments > Payment history > Actions** on the affected row. Check the bank evidence first.

- **Correct payment details** changes the payment date, method, bank, instrument or reference. Choose the actual date received, even if earlier than the mistaken entry. Enter a reason. Payment read, create and cancel access are required. The amount, allocation lines, category and note stay fixed.
- **Reverse payment** removes a mistaken payment in full. **Record refund** records a full refund already made externally. Both dates must fall between the original payment date and today.

For a collections operator, grant Order payments Read, Create and Request within the intended order scope. The Request payment correction action always submits for independent review when the operator lacks Cancel on that order. The operator can withdraw their own request. Request alone never permits applying, approving, reversing or refunding payments. Reviewers need Read, Create and Cancel on the payment plus receivables approval on the order. The original stays posted until approval.

For operators with Cancel access, a change of payment method or a correction involving an issued receipt, either date outside the tenant's current calendar month, or a declared closed period requires another manager or administrator with payment access and receivables approval on the order. Check any external period closures with accounts. A configured ERP lock is binding even for administrators. Approval cannot override it or reopen an external ledger.

The original stays posted during review. Use **Review correction** to approve or reject, or to withdraw your own request. Resolve active invoice applications before correcting. If the receipt changes during review, reject or withdraw and review a new request.

On completion, one transaction reverses the original and posts a linked replacement with identical allocations. Do not enter the payment again. The old PDF remains available as a historical document. Issue a new receipt on the replacement only when required.

### Notes and bank matching

**Edit internal note** requires payment read and create access. It retains the prior note and the reason in history, even for a matched or locked payment. The change has no effect on the ledger or issued PDFs.

**Match bank statement** and **Remove bank match** require a manager or administrator with receivables approval and payment read and create access on this order. Match only a verified non-cash payment. Record a statement reference and reason. Resolve any pending correction first. A bank match blocks corrections, reversals and refunds. Matching is manual. It does not import or validate a bank feed. Resolve active invoice applications through the invoice before reversing, refunding or correcting a payment.

### Closing financial periods

An administrator with receivables enabled can open **Settings > Financial periods > Review period lock**. Check all companies and offices, outstanding corrections, unresolved matches and historical imports first. Set the last closed date, enter the closing reference and reason, and confirm. Only past dates are allowed. This workspace-wide lock is permanent and can only move forward. No date is set automatically.

The lock covers dated sales order payments, both dates on corrections and reversals, bank matching, customer invoice posting and dated commercial credits. A genuine refund on a locked original needs accounts review outside this workflow. A pending correction can still be rejected or withdrawn. The lock does not close an external ledger or prevent entering drafts, recording a note or collecting a new payment today on an old invoice.

### Cash checks

The application checks active cash totals on each INR sales order. It blocks a proposed total at or above INR 20,000 for a saved property unit and INR 2,00,000 for other orders. It applies the check to new payments, correction requests and approvals. The replaced payment is counted once. Orders without a saved unit use the general limit. These are operational limits, not a determination of legal eligibility. Check payer and related transactions across orders, other systems, historical balances, day and event totals, exemptions and payment evidence separately. Never reclassify a cash payment to get past a control.

### Checking retained payment history

Run the following commands in a protected environment using a consistent, independently restored backup. Set FINANCE_RESTORE_URL explicitly to the restored database and FINANCE_TENANT_ID to one tenant. The verifier requires read access across that tenant without row filtering. It runs in a read-only transaction and refuses filtered access. Store the baseline separately with restricted, tamper-resistant permissions. Never commit it.

```sh
node scripts/verify-financial-history.cjs baseline /secure/path/initial.json
node scripts/verify-financial-history.cjs compare /secure/path/initial.json
```

Compare a later restore against the earlier baseline. The verifier checks payment allocations and reversal state, checks control events against their audit entries and detects deleted or changed baseline evidence. A later reversal is allowed. The baseline holds hashes and counts for the selected tenant. A first baseline cannot detect evidence already absent at capture. Test PDF recovery and verify archived file hashes separately. Keep dated backup and restore evidence for the retention period agreed with accounts. The script does not configure backup retention.

## Reports and documents

**Sales Orders → Receivables** defaults to all categories. With a category filter, settlement, due dates, ageing, totals and counts cover that category only. To see fully paid instalments next to unpaid extras, select the order. Use **All categories** for unconfirmed charges. Previously opened lines remain unclassified and are included in combined balances. Their original allocation options continue to work.

The optional **Balances by category** section is available in the receipt and payment demand template editors. Existing layouts and archived PDFs are retained. The section shows all known balances. The request amount is still limited to unpaid, due, dated lines. There is no automatic delivery.

## Release checks

- Run the isolated local payment document and receivables suites and the pending charge browser suite. The synthetic history check includes a forced rollback, row hashes and policy comparison.
- Verify staging against a backup before production release. Compare record counts and monetary totals by tenant and currency, including posted allocations and reversals. Verify existing receipt archive hashes and sample both an old and a newly opened schedule.
- Apply provisional extras before instalment revisions. Revision reads require PostgreSQL 15 or later for the security-invoker view. Use a coordinated release with the matching Prisma client and approval rules. Verify the runtime role can read the view and that existing profile grants are unchanged. Confirm manager approval scope explicitly before rollout.
- Once a revision has been activated, avoid running older writers or report code that sums original rows without transfers. Use the current effective line view for all collections and reconciliation. If a rollback is necessary, suspend writes and retain a revision-aware reader until the recovery release is verified.
- For application rollback, retain the added fields and trigger. Stop category-specific entry during rollback because older clients cannot choose the category. Reconcile any new activity before resuming. Do not drop populated columns or roll back customer transactions.
