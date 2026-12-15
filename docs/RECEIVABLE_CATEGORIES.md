# Receivable categories

## Opening a schedule

In **Sales Orders → Payments → Open receivables**, review both the date and category on each line. The accepted quotation determines which amounts form the consideration. Included charges stay within that amount. For an order without instalments, the order consideration is one line.

Choose the correct category for each separate charge. The default is **Additional charges**. The other choices are **Statutory charges**, **Maintenance**, **Taxes**, **Deposits** and **Other charges**. Review these choices against the accepted agreement before confirming. The category and original due date are preserved. Authorised managers can revise the due date on an outstanding line. A blank date excludes a line from overdue totals and payment demands. A previously unpriced charge gets its category when the positive amount is confirmed. A zero confirmation adds no line.

The category describes a receivable owed to the issuing business. It does not change the agreement, calculate tax, post a ledger entry or record an external payment to an authority. Reconcile any direct payments and the actual agreed amounts before opening a schedule. Never enter a payment to a third party as money received by the company.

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

## Reports and documents

**Sales Orders → Receivables** defaults to all categories. With a category filter, settlement, due dates, ageing, totals and counts cover that category only. To see fully paid instalments next to unpaid extras, select the order. Use **All categories** for unconfirmed charges. Previously opened lines remain unclassified and are included in combined balances. Their original allocation options continue to work.

The optional **Balances by category** section is available in the receipt and payment demand template editors. Existing layouts and archived PDFs are retained. The section shows all known balances. The request amount is still limited to unpaid, due, dated lines. There is no automatic delivery.

## Release checks

- Run the isolated local payment document and receivables suites and the pending charge browser suite. The synthetic history check includes a forced rollback, row hashes and policy comparison.
- Verify staging against a backup before production release. Compare record counts and monetary totals by tenant and currency, including posted allocations and reversals. Verify existing receipt archive hashes and sample both an old and a newly opened schedule.
- Apply the additive migration before deploying the new Prisma client. It adds nullable fields with no historical updates. No role grants, quotation revisions or tenant template publications are required.
- For application rollback, retain the added fields and trigger. Stop category-specific entry during rollback because older clients cannot choose the category. Reconcile any new activity before resuming. Do not drop populated columns or roll back customer transactions.
