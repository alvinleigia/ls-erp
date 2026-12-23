import { test, expect, type Page } from "@playwright/test"
import { emptyQuotationContent } from "../../modules/sales-documents/quotation-validation"
import { calculateQuotation } from "../../modules/sales-documents/quotation-calculation"
import { moduleKeys, moduleSettings } from "../../platform/modules"

async function fixture(page: Page, options: { limited?: boolean; draft?: boolean; generic?: boolean } = {}) {
  const content = { ...structuredClone(emptyQuotationContent), supplierName: "Sample Business", title: "Sample accepted agreement", currency: "INR", bookingDate: "2026-11-04", terms: "Saved accepted terms", bank: { ...emptyQuotationContent.bank, accountName: "Sample Business" }, lines: [{ description: "Sample unit", quantity: "1", unit: "unit", rate: "1000" }], instalments: [{ label: "Booking", percent: "10", days: 0, note: "" }, { label: "Balance", percent: "90", days: 30, note: "" }] }
  const snapshot = { content, calculation: calculateQuotation(content), customer: { name: "Sample Customer", email: "customer@example.test", phone: null }, opportunity: "Sample opportunity", context: [], locale: "en-IN", dateFormat: "dd/MM/yyyy", numberFormat: "US_UK", currencySymbolPlacement: "BEFORE", actor: "Sample admin", template: null,
    items: options.generic ? [] : [{ kind: "UNIT", itemId: "unit", code: "UNIT-001", name: "Sample unit", version: 1 }],
    participants: { format: 1, participants: ["Sample Customer", "Additional Customer"].map((name, index) => ({ role: index ? "ADDITIONAL_CUSTOMER" : "CUSTOMER", party: { kind: "PERSON", id: `customer-${index}`, name, email: `customer${index}@example.test`, phone: null, sourceVersion: 1 } })) },
  }
  const record = { id: "test", title: content.title, reference: "SO-000001", orderedOn: "2026-11-04", customerName: "Sample Customer", currency: "INR", consideration: "1000", quotationId: "quote", revision: 2, version: 2, status: options.draft ? "DRAFT" : "CONFIRMED", createdAt: "2026-11-04T10:00:00Z", snapshot, canConfirm: false, canCancel: !options.limited, recordAccess: { resource: "salesOrders", id: "test", permissions: { "salesOrders.read": true, "salesOrders.edit": !options.limited } }, history: [{ version: 1, status: "DRAFT", actorName: "Sample admin", createdAt: "2026-11-04T09:00:00Z", reason: "" }, { version: 2, status: "CONFIRMED", actorName: "Sample admin", createdAt: "2026-11-04T10:00:00Z", reason: "" }],
    amendments: [], dateHistory: [], dateReviewPending: false,
    ...(options.draft ? { confirmationReview: { configurationVersion: 3, missing: [{ participant: "Sample Customer", label: "Postal code" }] } } : {}),
  }
  const reads: string[] = [], writes: string[] = [], unexpected: string[] = []
  await page.route("**/api/**", async route => {
    const req = route.request(), path = new URL(req.url()).pathname, json = (body: unknown, status = 200) => route.fulfill({ json: body, status })
    if (req.method() !== "GET") { writes.push(path); return json({ error: "No business writes in this fixture." }, 403) }
    reads.push(path)
    if (path === "/api/auth/session") return json({ user: { id: "admin", name: "Sample admin", role: "ADMIN" }, expires: "2099-01-01" })
    if (path === "/api/modules") return json({ modules: moduleSettings(moduleKeys.map(key => ({ key, allowed: !options.limited ? key !== "invoicing" : ["crm", "salesDocuments", "salesOrders"].includes(key), enabled: !options.limited ? key !== "invoicing" : ["crm", "salesDocuments", "salesOrders"].includes(key) }))), permissions: options.limited ? ["salesOrders.read", "quotations.read"] : null })
    if (path === "/api/settings/display") return json({ settings: { locale: "en-IN", currency: "INR", dateFormat: "dd/MM/yyyy", timeZone: "Asia/Kolkata", numberFormat: "US_UK", currencySymbolPlacement: "BEFORE" } })
    if (path === "/api/settings/terminology") return json({ labels: {} })
    if (path === "/api/sales-orders/test") return json(record)
    if (path.endsWith("/tax-agreement")) return json({ acceptance: null })
    if (path.endsWith("/documents")) return json({ providers: [{ key: "order-acknowledgement", name: "Order acknowledgement" }], latest: [], items: [{ id: "issued", providerKey: "order-acknowledgement", reference: "SO-000001/ACK/001", templateVersion: 1, isLatest: true, createdAt: record.createdAt }], canIssue: true, recordAccess: { permissions: { "orderDocuments.export": true } }, total: 1, page: 1, pageSize: 10 })
    if (path.endsWith("/reservations")) return json({ units: [{ itemId: "unit", code: "UNIT-001", name: "Sample unit", available: false }], items: [{ id: "reservation", itemCode: "UNIT-001", itemName: "Sample unit", status: "ALLOCATED", expiresAt: "2026-11-07T00:00:00Z", events: [] }], total: 1, page: 1, pageSize: 10, canRelease: true })
    if (path.endsWith("/receivables")) return json({ account: null, currency: "INR", status: record.status, today: "2026-11-05", plan: { blocked: null, total: "1000", lines: [{ label: "Booking", amount: "100", dueOn: "2026-11-04" }] }, lines: [], items: [], total: 0, page: 1, pageSize: 10, canOpen: true })
    if (path.endsWith("/invoices")) return json({ items: [], canCreate: false, notice: "No invoices prepared.", total: 0, page: 1, pageSize: 10 })
    unexpected.push(path); return json({ items: [] })
  })
  return { reads, writes, unexpected, record }
}

async function paymentsView(page: Page, mode: "manager" | "requester" | "read-only" | "cancelled" = "manager", review = false) {
  const state = await fixture(page)
  const endpoint = "/api/sales-orders/test/receivables"
  const manager = mode === "manager", cancelled = mode === "cancelled"
  const lines = [
    { id: "one", label: "Booking deposit", amount: "100000", paid: cancelled ? "0" : "100000", outstanding: cancelled ? "100000" : "0", dueOn: "2026-11-01" },
    { id: "two", label: "Allotment", amount: "400000", paid: cancelled ? "0" : "150000", outstanding: cancelled ? "400000" : "250000", dueOn: "2026-11-03", expectedOn: "2026-11-09" },
    { id: "three", label: "First instalment", amount: "500000", paid: "0", outstanding: "500000", dueOn: "2026-11-05" },
    { id: "four", label: "Final instalment", amount: "1000000", paid: "0", outstanding: "1000000", dueOn: "2026-12-20" },
    { id: "five", label: "Documentation and processing fees", category: "ADDITIONAL", amount: "250000", paid: "0", outstanding: "250000", dueOn: null, condition: "After 50% work completion" },
  ].map(line => ({ category: "CONSIDERATION", originalDueOn: line.dueOn, ...line }))
  const pending = [{ label: "Registration", sourceKey: "registration", provisional: { category: "STATUTORY", quoted: "15000", reason: "Pending final amount" } }]
  const payment = { id: "posted", amount: "150000", status: "POSTED", method: "BANK_TRANSFER", transferType: "NEFT",
    actorName: "Sample admin", receivedOn: "2026-11-04", reference: "DEMO-002", createdAt: "2026-11-04T12:15:00Z",
    bankName: "Sample Bank", note: "Partial payment against allotment" }
  const refund = { ...payment, id: "refunded", reference: "DEMO-000", status: "REVERSED", note: "",
    reversal: { kind: "REFUND", reason: "Returned to payer", reference: "REF-001", actorName: "Sample admin", effectiveOn: "2026-11-05" } }
  const correctionRequest = review ? { id: "proposal", actorName: "Sample requester", reason: "Verified statement", own: false, canReview: true,
    details: { receivedOn: "2026-02-10", bankName: "Sample Bank", reference: payment.reference, method: payment.method, transferType: "NEFT", closedPeriod: true } } : null
  const operator = manager || mode === "requester"
  const original = { ...payment, id: "previous", receivedOn: "2026-11-01", status: "REVERSED",
    reversal: { ...refund.reversal, kind: "CORRECTION", reason: "Date corrected" } }
  const active = operator ? [{ ...payment, pending: correctionRequest, replaces: { original, reason: "Date corrected" } },
    { ...payment, id: "deposit", reference: "DEMO-001", amount: "100000", note: "" }] : []
  await page.route("**" + endpoint + "/follow-ups", route => route.fulfill({ json: { canCreate: false } }))
  await page.route("**/api/crm/work?collectionOrderId=test&*", route => route.fulfill({ json: { items: [], total: 0, page: 1, pageSize: 5, totalPages: 1 } }))
  await page.route("**" + endpoint + "?*", route => {
    const paymentView = new URL(route.request().url()).searchParams.get("payments")
    const items = operator && paymentView === "all" ? [...active, original, refund] : active
    return route.fulfill({ json: {
    paymentView, historicalCount: operator ? 2 : 0,
    account: { total: "2250000", version: 3 }, currency: "INR", today: "2026-11-05", status: cancelled ? "CANCELLED" : "CONFIRMED",
    plan: { lines, pending }, lines, items, canReadPayments: operator, canRecord: operator, canChangeDates: manager,
    canConfirmCharge: manager, canManageEstimates: manager, canCorrect: operator, canReverse: manager, canAnnotate: operator, canReconcile: manager, total: items.length, page: 1, pageSize: 10,
    paid: cancelled ? "0" : "250000", outstanding: cancelled ? "0" : "2000000", overdue: cancelled ? "0" : "250000",
    categoryBalances: cancelled ? [] : [
      { category: "CONSIDERATION", amount: "2000000", paid: "250000", outstanding: "1750000" },
      { category: "ADDITIONAL", amount: "250000", paid: "0", outstanding: "250000" },
    ],
    } })
  })
  await page.goto("/sales-orders/test")
  await page.getByRole("tab", { name: "Payments", exact: true }).click()
  const section = page.getByRole("region", { name: "Receivables", exact: true })
  await expect(section.locator("dt").filter({ hasText: "Known total" })).toBeVisible()
  return { ...state, section }
}

test("narrow payment cards keep charge words, dates and amounts intact", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 })
  const { section } = await paymentsView(page)
  const schedule = section.getByRole("list", { name: "Payment schedule" })
  const charge = schedule.getByRole("listitem").filter({ hasText: "Documentation and processing fees" })
  const title = charge.getByText("Documentation and processing fees", { exact: true })
  await expect(title).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 })
    expect(await title.evaluate(el => {
      const range = document.createRange()
      return [...el.textContent!.matchAll(/\S+/g)].every(word => {
        range.setStart(el.firstChild!, word.index)
        range.setEnd(el.firstChild!, word.index + word[0].length)
        return range.getClientRects().length === 1
      })
    })).toBe(true)
    const badge = await charge.getByText("Unscheduled").boundingBox()
    const heading = await title.boundingBox()
    expect(badge!.y).toBeGreaterThanOrEqual(heading!.y + heading!.height)
    for (const field of [schedule.getByText("01/11/2026", { exact: true }), charge.locator("dd").first()]) {
      await expect(field).toBeVisible()
      expect(await field.evaluate(el => el.getBoundingClientRect().height < 2 * parseFloat(getComputedStyle(el).lineHeight))).toBe(true)
    }
    expect(await schedule.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    await charge.screenshot({ path: test.info().outputPath(`charge-${width}.png`), animations: "disabled" })
  }
})

test("responsive payment schedule, charge review and history retain permitted actions", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  const { section, writes, reads } = await paymentsView(page)
  await page.evaluate(() => document.documentElement.classList.remove("dark"))
  const schedule = section.getByRole("table", { name: "Payment schedule" })
  const row = schedule.getByRole("row").filter({ hasText: "Allotment" })
  for (const status of ["Part paid", "Overdue"]) await expect(row.getByText(status, { exact: true })).toBeVisible()
  for (const status of ["Paid", "Upcoming", "Due today", "Unscheduled"]) await expect(schedule.getByText(status, { exact: true })).toBeVisible()
  await expect(section.getByRole("button", { name: /Actions for Booking deposit/ })).toHaveCount(0)
  await section.screenshot({ path: test.info().outputPath("schedule.png"), animations: "disabled" })
  await row.getByRole("button", { name: /Actions for Allotment/ }).click()
  await page.getByRole("menuitem", { name: "Manage dates" }).click()
  await expect(page.getByRole("dialog")).toContainText("Allotment")
  await page.getByRole("button", { name: "Cancel", exact: true }).click()
  await section.getByText("Charges to be confirmed (1)").click()
  await expect(section.getByRole("button", { name: "Revise estimate for Registration" })).toBeVisible()
  await section.getByText("Charges to be confirmed (1)").click()
  await section.getByRole("tab", { name: "Payment history" }).click()
  await expect(section.getByRole("table", { name: "Payment history" })).toBeVisible()
  await section.getByRole("button", { name: /Show details for Payment DEMO-002/ }).click()
  await expect(section.getByText("Partial payment against allotment")).toBeVisible()
  await section.screenshot({ path: test.info().outputPath("history.png"), animations: "disabled" })
  await page.setViewportSize({ width: 810, height: 1000 })
  await expect(section.getByText("Sample Bank", { exact: true })).toHaveCount(1)
  await section.screenshot({ path: test.info().outputPath("tablet.png"), animations: "disabled" })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(section.getByRole("list", { name: "Payment history" })).toBeVisible()
  await expect(section.getByText("Partial payment against allotment")).toBeVisible()
  await section.screenshot({ path: test.info().outputPath("history-mobile.png"), animations: "disabled" })
  const history = section.getByRole("checkbox", { name: /Show historical entries/ })
  await expect(history).not.toBeChecked()
  await expect(section.getByText("DEMO-000", { exact: true })).toHaveCount(0)
  await expect(section.getByText("DEMO-002", { exact: true })).toHaveCount(1)
  await expect(section.getByText("Correction history", { exact: true })).toBeVisible()
  await history.check()
  await expect(section.getByText("DEMO-002", { exact: true })).toHaveCount(2)
  await expect(section.getByText("Corrected", { exact: true })).toBeVisible()
  await section.getByRole("button", { name: /Actions for Payment DEMO-000/ }).click()
  await expect(page.getByRole("menuitem", { name: "Receipt documents" })).toBeVisible()
  await expect(page.getByRole("menuitem", { name: "Reverse payment" })).toHaveCount(0)
  await page.keyboard.press("Escape")
  await history.uncheck()
  await expect(section.getByText("DEMO-002", { exact: true })).toHaveCount(1)
  await expect(section.getByText("DEMO-000", { exact: true })).toHaveCount(0)
  const actions = section.getByRole("button", { name: /Actions for Payment DEMO-002/ })
  await actions.click()
  await page.getByRole("menuitem", { name: "Reverse payment" }).click()
  await expect(page.getByRole("dialog")).toContainText("DEMO-002")
  await page.getByRole("button", { name: "Go back" }).click()
  await actions.click()
  await page.getByRole("menuitem", { name: "Receipt documents" }).click()
  await expect(page.getByRole("region", { name: "Payment receipt documents" })).toBeVisible()
  await expect.poll(() => reads.includes("/api/payment-receipts/posted/documents")).toBe(true)
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).pointerEvents)).toBe("auto")
  await section.getByRole("tab", { name: "Schedule", exact: true }).click()
  await expect(section.getByRole("list", { name: "Payment schedule" })).toBeVisible()
  await section.screenshot({ path: test.info().outputPath("mobile.png"), animations: "disabled" })
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  expect(writes).toEqual([])
})

for (const mode of ["read-only", "cancelled"] as const) {
  test(`${mode} payment schedule does not allow payment or date changes`, async ({ page }) => {
    const { section, writes } = await paymentsView(page, mode)
    await expect(section.getByRole("tab", { name: "Payment history" })).toHaveCount(0)
    await expect(section.getByRole("button", { name: /Record payment|Actions for/ })).toHaveCount(0)
    await section.getByText("Charges to be confirmed (1)").click()
    await expect(section.getByRole("button", { name: /Confirm amount|Revise estimate/ })).toHaveCount(0)
    if (mode === "cancelled") {
      await expect(section.getByText("Cancelled", { exact: true })).toHaveCount(5)
      await expect(section.getByText("Paid", { exact: true })).toHaveCount(0)
    }
    expect(writes).toEqual([])
  })
}

async function paymentForm(page: Page, scenario: "success" | "rejected" | "refresh failure") {
  const state = await fixture(page)
  const endpoint = "/api/sales-orders/test/receivables"
  const line = { id: "first", originalDueOn: "2026-11-04", label: "Booking", amount: "1000", category: "CONSIDERATION", dueOn: "2026-11-04" }
  let posted = false, failRefresh = scenario === "refresh failure"
  await page.route("**" + endpoint + "/follow-ups", route => route.fulfill({ json: { canCreate: false } }))
  await page.route("**/api/crm/work?collectionOrderId=test&*", route => route.fulfill({
    json: { items: [], total: 0, page: 1, pageSize: 5, totalPages: 1 },
  }))
  await page.route("**" + endpoint + "?*", route => {
    if (posted && failRefresh) {
      failRefresh = false
      return route.fulfill({ status: 503, json: { error: "Refresh unavailable" } })
    }
    const paid = posted ? "100" : "0", outstanding = posted ? "900" : "1000"
    return route.fulfill({ json: {
      paymentView: "active", historicalCount: 0, account: { total: "1000", version: posted ? 2 : 1 }, currency: "INR", today: "2026-11-05", status: "CONFIRMED",
      plan: { lines: [line] }, lines: [{ ...line, paid, outstanding }], items: [], canRecord: true,
      paid, outstanding, overdue: outstanding, categoryBalances: [{ category: line.category, amount: line.amount, paid, outstanding }],
    } })
  })
  await page.route("**" + endpoint + "/payments", route => {
    state.writes.push(route.request().method())
    if (scenario === "rejected") return route.fulfill({ status: 409, json: { error: "Duplicate reference" } })
    posted = true
    return route.fulfill({ json: { ...route.request().postDataJSON(), id: "saved", status: "POSTED" } })
  })
  await page.goto("/sales-orders/test")
  await page.getByRole("tab", { name: "Payments", exact: true }).click()
  await page.getByRole("button", { name: "Record payment" }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel("Amount (INR)").fill("100")
  await dialog.getByLabel("Transfer / instrument type").selectOption("NEFT")
  await dialog.getByLabel("Payment reference").fill("TEST-REF")
  await dialog.getByRole("button", { name: "Save payment" }).click()
  return { dialog, writes: state.writes, notice: page.getByRole("status").filter({ hasText: "Payment recorded" }) }
}

test("saved payment shows a toast and an inline confirmation alongside updated balances", async ({ page }) => {
  const { dialog, writes, notice } = await paymentForm(page, "success")
  await expect(dialog).toBeHidden()
  await expect(page.locator("[data-sonner-toast]")).toContainText("Payment recorded")
  await expect(notice).toContainText("INR 100.00 · NEFT")
  await page.getByText("Balances by category", { exact: true }).click()
  await expect(page.getByRole("table", { name: "Balances by category" })).toContainText("INR 900.00")
  await page.screenshot({ path: test.info().outputPath("payment-saved.png"), animations: "disabled" })
  await page.getByRole("button", { name: "Record payment" }).click()
  await expect(notice).toHaveCount(0)
  expect(writes).toEqual(["POST"])
})

test("rejected payment retains the form without success feedback", async ({ page }) => {
  const { dialog, writes, notice } = await paymentForm(page, "rejected")
  await expect(dialog.getByRole("alert")).toContainText("Duplicate reference")
  await expect(dialog.getByLabel("Payment reference")).toHaveValue("TEST-REF")
  await expect(notice).toHaveCount(0)
  await expect(page.locator("[data-sonner-toast]")).toHaveCount(0)
  expect(writes).toEqual(["POST"])
})

test("mobile payment confirmation survives a failed reload and refresh does not repost", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const { dialog, writes, notice } = await paymentForm(page, "refresh failure")
  await expect(dialog).toBeHidden()
  const warning = page.getByRole("alert").filter({ hasText: "Your changes were saved" })
  await expect(warning).toContainText("Refresh receivables")
  await expect(notice).toBeVisible()
  await expect(page.getByRole("button", { name: "Record payment" })).toHaveCount(0)
  await page.getByRole("button", { name: "Refresh receivables" }).click()
  await page.getByText("Balances by category", { exact: true }).click()
  await expect(page.getByRole("list", { name: "Balances by category" })).toContainText("INR 900.00")
  await expect(warning).toHaveCount(0)
  await expect(notice).toBeVisible()
  await page.screenshot({ path: test.info().outputPath("payment-saved-mobile.png"), animations: "disabled" })
  expect(writes).toEqual(["POST"])
})

test("order sections load on demand and preserve the selected tab in its URL", async ({ page }) => {
  const state = await fixture(page)
  await page.goto("/sales-orders/test")
  await expect(page.getByLabel("Order summary")).toContainText("SO-000001")
  await expect(page.getByRole("tab", { name: "Overview", exact: true })).toHaveAttribute("aria-selected", "true")
  await expect(page.getByRole("heading", { name: "Calculated summary", exact: true })).toBeVisible()
  expect(state.reads.some(path => /\/(documents|reservations|receivables|invoices)$/.test(path))).toBe(false)
  await page.screenshot({ path: test.info().outputPath("overview-desktop.png"), fullPage: true, animations: "disabled" })
  await page.getByRole("tab", { name: "Customers", exact: true }).click()
  await expect(page.getByRole("tabpanel", { name: "Customers", exact: true })).toContainText("Additional Customer")
  await expect(page.getByRole("heading", { name: "Price and discount", exact: true })).toHaveCount(0)
  await page.getByRole("tab", { name: "Documents", exact: true }).click()
  await expect(page.getByRole("link", { name: "Download issued PDF", exact: true })).toBeVisible()
  expect(state.reads.some(path => path.endsWith("/reservations"))).toBe(false)
  const url = page.url(); await page.reload()
  await expect(page).toHaveURL(url)
  await expect(page.getByRole("tab", { name: "Documents", exact: true })).toHaveAttribute("aria-selected", "true")
  await expect(page.getByRole("link", { name: "Download issued PDF", exact: true })).toHaveAttribute("href", /issued\/pdf/)
  await page.getByRole("tab", { name: "Units", exact: true }).click()
  await expect(page.getByRole("region", { name: "Unit reservations", exact: true })).toContainText("Allocated")
  await page.getByRole("tab", { name: "Payments", exact: true }).click()
  await expect(page.getByRole("button", { name: "Open receivables", exact: true })).toBeVisible()
  await page.getByText("Agreed instalment schedule", { exact: true }).click()
  await expect(page.getByRole("heading", { name: "Instalment schedule", exact: true })).toBeVisible()
  await page.getByRole("tab", { name: "History", exact: true }).click()
  await expect(page.getByRole("tabpanel")).toContainText("Confirmed")
  expect(state.writes).toEqual([]); expect(state.unexpected).toEqual([])
})

test("mobile navigation contains long sections and keeps destructive actions behind confirmation", async ({ page }) => {
  const state = await fixture(page)
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto("/sales-orders/test")
  await expect(page.getByLabel("Order summary")).toBeVisible()
  await page.getByRole("tab", { name: "Documents", exact: true }).click()
  await expect(page.getByRole("link", { name: "Download issued PDF", exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: test.info().outputPath("documents-mobile.png"), fullPage: true, animations: "disabled" })
  await page.getByRole("tab", { name: "Units", exact: true }).click(); await page.getByRole("button", { name: "Release unit", exact: true }).click()
  await expect(page.getByRole("button", { name: "Confirm release", exact: true })).toBeDisabled()
  await page.getByRole("button", { name: "Go back", exact: true }).click()
  await page.getByRole("tab", { name: "Payments", exact: true }).click(); await page.getByRole("button", { name: "Open receivables", exact: true }).click()
  await expect(page.getByRole("dialog")).toContainText("Amounts include approved order amendments and known extra charges")
  await page.getByRole("button", { name: "Go back", exact: true }).click()
  await page.getByRole("tab", { name: "Overview", exact: true }).click()
  await page.getByText("Bank instructions and terms", { exact: true }).click()
  await expect(page.getByRole("heading", { name: "Bank details", exact: true })).toBeVisible()
  await expect(page.getByRole("tabpanel")).toContainText("Saved accepted terms")
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect(state.writes).toEqual([])
})

test("restricted and generic orders retain saved values without exposing module tabs", async ({ page }) => {
  const state = await fixture(page, { limited: true, generic: true })
  await page.goto("/sales-orders/test?l.record-view.tab=documents")
  await expect(page.getByRole("tab", { name: "Overview", exact: true })).toHaveAttribute("aria-selected", "true")
  await expect(page.getByRole("tab", { name: "Documents", exact: true })).toHaveCount(0)
  await expect(page.getByRole("tab", { name: "Units", exact: true })).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Cancel sales order", exact: true })).toHaveCount(0)
  await page.getByRole("tab", { name: "Payments", exact: true }).click()
  await page.getByText("Agreed instalment schedule", { exact: true }).click()
  await expect(page.getByRole("tabpanel")).toContainText("Balance")
  expect(state.reads.some(path => /\/(documents|reservations|receivables|invoices)$/.test(path))).toBe(false)
  expect(state.writes).toEqual([])
})

test("incomplete confirmation requirements remain visible when switching sections", async ({ page }) => {
  await fixture(page, { draft: true })
  await page.goto("/sales-orders/test")
  await expect(page.getByRole("region", { name: "Confirmation review", exact: true })).toContainText("Postal code")
  await page.getByRole("tab", { name: "History", exact: true }).click()
  await expect(page.getByRole("region", { name: "Confirmation review", exact: true })).toContainText("Postal code")
  await expect(page.getByRole("button", { name: "Confirm sales order", exact: true })).toHaveCount(0)
  await page.getByRole("tab", { name: "History", exact: true }).press("Home")
  await expect(page.getByRole("tab", { name: "Overview", exact: true })).toBeFocused()
})

test("a request-only operator can propose a bank change without reversal or approval actions", async ({page})=>{
  const { section, writes } = await paymentsView(page, "requester")
  const submitted: { action: string }[] = []
  await page.route("**/receivables/payments/posted/corrections", route => {
    submitted.push(route.request().postDataJSON())
    return route.fulfill({ json: { kind: "REQUEST" } })
  })
  await section.getByRole("tab", { name: "Payment history" }).click()
  await section.getByRole("button", { name: /Actions for Payment DEMO-002/ }).click()
  await expect(page.getByRole("menuitem", { name: /Reverse payment|Record refund|Match bank statement/ })).toHaveCount(0)
  await page.getByRole("menuitem", { name: "Request payment correction" }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog).toContainText("All your corrections need approval")
  await dialog.locator("#payment-bank").fill("Correct bank")
  await dialog.getByLabel("Reason", {exact:true}).fill("Verified bank name")
  await expect(dialog.getByRole("button", { name: /Save correction|Approve correction/ })).toHaveCount(0)
  await dialog.getByRole("button", { name: "Request correction" }).click()
  await expect(section).toContainText("Correction requested")
  expect(submitted.map(s=>s.action)).toEqual(["SUBMIT"])
  expect(writes).toEqual([])
})

test("a mobile payment correction can predate the original without reversing the payment manually", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const { section, writes } = await paymentsView(page)
  const submitted: unknown[] = []
  await page.route("**/receivables/payments/posted/corrections", route => {
    submitted.push(route.request().postDataJSON())
    return route.fulfill({ json: { kind: "REQUEST" } })
  })
  await section.getByRole("tab", { name: "Payment history" }).click()
  await section.getByRole("button", { name: /Actions for Payment DEMO-002/ }).click()
  await expect(page.getByRole("menuitem", { name: "Record refund" })).toBeVisible()
  await page.getByRole("menuitem", { name: "Correct payment details" }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.locator("#payment-date")).toHaveValue("04/11/2026")
  await expect(dialog.locator("#payment-amount, #payment-allocation")).toHaveCount(0)
  await dialog.getByLabel("Reason", { exact: true }).fill("Verified bank statement")
  await expect(dialog.getByRole("button", { name: "Save correction" })).toBeDisabled()
  await dialog.locator("#payment-date").fill("10/02/2026")
  await expect(dialog).toContainText("approval from a different manager")
  await expect(dialog.getByRole("table", { name: "Payment changes" })).toContainText("10/02/2026")
  await dialog.screenshot({ path: test.info().outputPath("correct-mobile.png"), animations: "disabled" })
  await dialog.getByRole("button", { name: "Request correction" }).click()
  await expect(dialog).toHaveCount(0)
  await expect(section).toContainText("Correction requested")
  expect(submitted).toEqual([{ action: "SUBMIT", version: 3, requestKey: expect.any(String), reason: "Verified bank statement",
    details: { receivedOn: "2026-02-10", bankName: "Sample Bank", reference: "DEMO-002", method: "BANK_TRANSFER", transferType: "NEFT", closedPeriod: false } }])
  expect(writes).toEqual([])
})

test("a manager reviews the proposed date and can approve only the saved request", async ({ page }) => {
  const { section, writes } = await paymentsView(page, "manager", true)
  const submitted: unknown[] = []
  await page.route("**/receivables/payments/posted/corrections", route => {
    submitted.push(route.request().postDataJSON())
    return route.fulfill({ json: { kind: "APPROVE" } })
  })
  await section.getByRole("tab", { name: "Payment history" }).click()
  await expect(section.getByText("Correction pending")).toBeVisible()
  await section.getByRole("button", { name: /Actions for Payment DEMO-002/ }).click()
  await expect(page.getByRole("menuitem", { name: /Reverse payment|Record refund/ })).toHaveCount(0)
  await page.getByRole("menuitem", { name: "Review correction" }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog).toContainText("Sample requester")
  await expect(dialog.locator("#payment-date")).toHaveValue("10/02/2026")
  await expect(dialog.locator("#payment-date")).toBeDisabled()
  await expect(dialog.locator("#payment-method")).toBeDisabled()
  await expect(dialog.getByRole("button", { name: "Reject" })).toBeDisabled()
  await dialog.getByRole("button", { name: "Approve correction" }).click()
  await expect(section).toContainText("Payment details corrected")
  expect(submitted).toEqual([{ action: "APPROVE", version: 3, requestKey: expect.any(String), proposalId: "proposal" }])
  expect(writes).toEqual([])
})

test("internal note and bank matching use dedicated actions without reporting a new payment",async ({page})=>{
  await page.setViewportSize({width:390,height:844})
  const {section,writes}=await paymentsView(page)
  const submitted:unknown[]=[]
  await page.route("**/receivables/payments/posted/controls",route=>{
    submitted.push(route.request().postDataJSON())
    return route.fulfill({json:{}})
  })
  await section.getByRole("tab",{name:"Payment history"}).click()
  for (const [action,label,value,submit] of [
    ["Edit internal note","Internal note","Migrated receipt verified","Save note"],
    ["Match bank statement","Bank statement reference","Bank row 07","Match bank statement"],
  ]) {
    await section.getByRole("button",{name:/Actions for Payment DEMO-002/}).click()
    await page.getByRole("menuitem",{name:action}).click()
    const dialog=page.getByRole("dialog")
    await dialog.getByRole("textbox",{name:label,exact:true}).fill(value)
    await expect(dialog.getByRole("button",{name:submit})).toBeDisabled()
    await dialog.getByLabel("Reason").fill("Checked evidence")
    await dialog.getByRole("button",{name:submit}).click()
    await expect(dialog).toHaveCount(0)
  }
  expect(submitted).toEqual([expect.objectContaining({kind:"NOTE",value:"Migrated receipt verified"}),expect.objectContaining({kind:"RECONCILE",value:"Bank row 07"})])
  expect(writes).toEqual([])
})

test("financial period lock requires administrator confirmation in the settings dialog",async ({page})=>{
  const {writes}=await fixture(page)
  const submitted:unknown[]=[]
  await page.route("**/api/modules",route=>route.fulfill({json:{canManage:true,permissions:null,modules:moduleSettings(moduleKeys.map(key=>({key,allowed:true,enabled:true})))}}))
  await page.route("**/api/settings",route=>route.fulfill({json:{settings:{locale:"en-IN",currency:"INR",timeZone:"Asia/Kolkata",dateFormat:"dd/MM/yyyy",timeFormat:"H24",firstDayOfWeek:"MONDAY",emailNotificationsEnabled:false,currencySymbolPlacement:"BEFORE",numberFormat:"US_UK",workingHours:[],overrides:[]}}}))
  await page.route("**/api/financial-periods",route=>{
    if(route.request().method()==="POST") submitted.push(route.request().postDataJSON())
    return route.fulfill({json:{version:submitted.length,history:[],today:"2026-12-01"}})
  })
  await page.goto("/settings")
  await page.getByRole("button",{name:"Review period lock"}).click()
  const dialog=page.getByRole("dialog")
  await dialog.getByPlaceholder("DD/MM/YYYY").fill("31/03/2026")
  await dialog.getByLabel("Closing reference and reason").fill("Reviewed by accounts")
  const lock=dialog.getByRole("button",{name:"Lock period permanently"})
  await expect(lock).toBeDisabled()
  await dialog.getByRole("checkbox").check()
  await dialog.screenshot({path:test.info().outputPath("lock.png")})
  await lock.click()
  await expect(dialog.getByRole("status")).toContainText("Accounts locked through")
  expect(submitted).toEqual([expect.objectContaining({version:0,confirmed:true,through:"2026-03-31"})])
  expect(writes).toEqual([])
})
