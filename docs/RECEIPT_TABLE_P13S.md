# Receipt detail tables and amount words - P13S

The optional **Payment details table** section contains posted payment purpose,
method, payer bank, transaction reference and payment date. Amount, balances,
allocations and historical status remain separate required receipt facts. The
existing recorded-payment section and original starter remain unchanged.

Registered sections can declare `providedFields` in their provider catalog.
Only these trusted source declarations satisfy individual-field requirements;
editable JSON cannot assert them. Missing source blocks fail before issuance.

`payment.amount-words` is an English display field from the canonical posted
amount and currency. INR uses lakh/crore and paise; other currencies retain their
code and use international number words with exact fractional digits. No floating
point, rounding, conversion, posting or balance calculation is introduced. Shared
`lib/money-words.ts` can be reused by other document providers.

The Ewissen layout uses the existing editor: customer and booking grey panels,
a dark banded payment table, a grey amount row with digits and bracketed words,
balances, allocations, terms and signing space. Repeating source rows retain
normal pagination. No new schema, tenant grant, existing record rewrite or
archive regeneration is needed. Existing issued PDFs retain their exact bytes.

Verification covers exact numbers, fractional edge cases, mandatory facts,
missing source rejection, source preparation and unchanged ledger balances,
plus document/PDF and native receipt/access regressions. Tenant publication is
performed only after the application supports the new registered field/section.

The optional **Balance summary as of issue** section presents booking total,
received to date and outstanding beside the booking/order reference. The four
columns use the same widths as the allocation table: reference left-aligned and
three monetary columns right-aligned. Its values reuse the
accepted receipt financial snapshot. It covers only those three registered
fields; payment amount, payment facts, allocations and the historical notice
remain independently required. Original starter layouts remain unchanged.

Highlighted draft notices reserve an additional 6 pt above the banner, including
continuation-page height calculations. Issued PDF geometry is unchanged.
The Ewissen receipt adds space above Payment details and uses the new banded
balance table after allocations. Redundant spacer paragraphs are removed and
the status notice sits with the terms. The sample remains one page at 9 pt body,
8 pt terms and five blank signing lines; longer real records still paginate.
The spacing/table revision passed 62 receipt, layout, panel, appearance, PDF and
letterhead checks plus targeted lint. Its one-page synthetic PDF was rendered
and visually inspected; editable wording and the three accepted totals were
checked against the prior template.

Local verification (2026-12-04): 47 focused document/PDF checks and all 14 native
receipt tests passed. The broader 137-check run passed 136 checks and exposed an
incorrect ISO-date expectation in the new test; that assertion was corrected,
and the full receipt file reran successfully. Type checking, optimized build,
targeted lint and one-page visual preview checks passed. Synthetic records only.
