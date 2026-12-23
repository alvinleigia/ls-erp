import { expect, test, type Page } from "@playwright/test"
import { moduleKeys, moduleSettings } from "../../platform/modules"
import { datasetHref } from "../../platform/reporting/record-dataset"

const quotes = [
  { id: "garden", title: "Garden Square · Plot 204", version: 9, consideration: "1250000", currency: "INR" },
  { id: "lake", title: "Lake Road · Apartment 18", version: 2, consideration: "74000", currency: "JPY" },
]
const orders = [
  { ...quotes[0], id: "first", quotationId: "garden", reference: "SO-000021", customerName: "Alex Taylor", revision: 9, status: "CONFIRMED",
    orderedOn: "2026-12-10", createdAt: "2026-12-11T05:00:00Z" },
  { ...quotes[1], id: "second", quotationId: "lake", reference: null, customerName: "Park View Properties", revision: 2, status: "DRAFT",
    orderedOn: null, createdAt: "2026-12-15T06:30:00Z" },
]
const opportunity = {
  id: "deal", version: 1, title: "Garden Square", contact: { id: "alex", name: "Alex Taylor" }, contactId: "alex",
  assignee: { id: "user", name: "Robin Shah" }, assignedUserId: "user", amount: "1250000", currency: "INR",
  stage: { id: "open", name: "Qualified", kind: "OPEN" }, stageId: "open", pipelineId: "sales", pipeline: { id: "sales", name: "Property sales", stages: [] },
  probability: 30, expectedCloseOn: "2026-12-20", outcome: "OPEN", customFields: [], createdAt: "2026-12-11T05:00:00Z", updatedAt: "2026-12-11T05:00:00Z",
}

async function preview(page: Page, path: string, mode: "regular" | "pages" | "readonly" = "regular") {
  const queries: URLSearchParams[] = [], writes: string[] = []
  await page.route("**/api/**", async route => {
    const request = route.request(), { pathname, searchParams } = new URL(request.url())
    const json = (data: unknown) => route.fulfill({ json: data })
    if (request.method() !== "GET") { writes.push(pathname); return route.abort() }
    if (pathname === "/api/modules") return json({ modules: moduleSettings(moduleKeys.map(key => ({ key, enabled: true, allowed: true }))),
      permissions: mode === "readonly" ? ["quotations.read", "quotationTemplates.read"] : null })
    if (pathname === "/api/settings/display") return json({ settings: { locale: "en-IN", dateFormat: "dd-MM-yyyy", timeZone: "Asia/Kolkata", currency: "INR", numberFormat: "US_UK" } })
    if (pathname === "/api/settings/terminology") return json({ labels: {} })
    if (pathname === "/api/crm/opportunities/deal") return json(opportunity)
    if (pathname === "/api/crm/pipelines/sales") return json(opportunity.pipeline)
    if (!["/api/sales-orders", "/api/crm/quotations", "/api/crm/quotation-templates", "/api/crm/opportunities/deal/quotations"].includes(pathname)) return json({ items: [], total: 0 })
    queries.push(searchParams)
    const q = searchParams.get("q") || "", pageSize = Number(searchParams.get("pageSize")), current = Number(searchParams.get("page"))
    const list = (rows: unknown[]) => json({ items: rows.slice((current - 1) * pageSize, current * pageSize), total: rows.length, canManage: mode !== "readonly" })
    if (pathname === "/api/crm/quotation-templates") return list([{ id: "standard", name: searchParams.get("archived") === "true" ? "Previous layout" : "Project standard", version: 4 }])
    if (pathname === "/api/crm/opportunities/deal/quotations") return list([quotes[0]])
    if (searchParams.has("dataset")) return list(["Booking deposit", "Final instalment"].map((label, index) => ({
      id: "garden:" + (index + 1), documentId: "garden", title: quotes[0].title, currency: "INR", instalmentLabel: label,
      plannedOn: searchParams.get("dataset")?.includes("undated") ? null : "2026-12-22", plannedAmount: index ? "1000000" : "250000",
    })))
    if (pathname === "/api/crm/quotations") return list(quotes.filter(row => row.title.includes(q)))
    const rows = mode === "pages" ? Array.from({ length: 21 }, (_, i) => ({ ...orders[0], id: String(i), reference: "SO-" + (i + 1), title: "Order " + (i + 1) })) : orders
    return list(rows.filter(row => row.title.includes(q) && (!searchParams.has("status") || row.status === searchParams.get("status"))))
  })
  await page.goto(path)
  if (mode !== "readonly") await page.evaluate(() => document.documentElement.classList.remove("dark"))
  return { queries, writes }
}

async function capture(page: Page, name: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
    [...document.querySelectorAll("main table, main ul[aria-label], main dd")].every(el =>
      el.scrollWidth <= el.clientWidth + 1 && el.parentElement!.scrollWidth <= el.parentElement!.clientWidth + 1)
  )).toBe(true)
  await page.locator("main").screenshot({ path: test.info().outputPath(name + ".png"), animations: "disabled" })
}

test("order references and status words stay together in full, compact and stacked layouts", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 850 })
  await preview(page, "/sales-orders")
  const panel = page.locator("main .erp-card[aria-busy]")
  const badge = panel.getByText("Confirmed", { exact: true })
  await expect(badge).toBeVisible()
  await page.getByLabel("Search orders").fill("Garden")
  await expect(panel.getByText("Draft", { exact: true })).toHaveCount(0)
  // Exercise the minimum column widths even with the preview host's narrower font.
  await page.addStyleTag({ content: "html { font-size: 18px } body { font-family: system-ui, sans-serif }" })
  for (const width of [1108, 1040, 700, 390, 280]) {
    await panel.evaluate((el, px) => { el.style.boxSizing = "content-box"; el.style.width = px + "px" }, width)
    await expect(panel.getByRole(width < 700 ? "list" : "table")).toBeVisible()
    await expect(panel.getByRole("columnheader", { name: "Source revision" })).toHaveCount(0)
    await expect(panel.getByText("Created", { exact: true })).toHaveCount(0)
    await expect(panel.getByText(/11-12-2026/)).toHaveCount(0)
    await expect(panel.getByText("10-12-2026", { exact: true })).toBeVisible()
    for (const label of [badge, panel.getByText("SO-000021", { exact: true })]) {
      const lines = await label.evaluate(el => {
        const range = document.createRange()
        range.selectNodeContents(el)
        return new Set(Array.from(range.getClientRects(), r => Math.round(r.top))).size
      })
      expect(lines, `single line at ${width}px`).toBe(1)
    }
    expect(await panel.evaluate(el => [...el.querySelectorAll("table, td, li, [data-tone]")].every(child =>
      child.scrollWidth <= child.clientWidth + 1 && child.getBoundingClientRect().right <= el.getBoundingClientRect().right + 1
    ))).toBe(true)
  }
})

test("orders preserve amounts, status, customer and order date across layouts", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 850 })
  const { queries, writes } = await preview(page, "/sales-orders")
  const table = page.getByRole("table", { name: /Sales orders/i })
  await expect(table.getByText("INR 1,250,000.00")).toBeVisible()
  await expect(table.getByText("JPY 74,000", { exact: true })).toBeVisible()
  await expect(table.getByRole("columnheader", { name: "Source revision" })).toHaveCount(0)
  await capture(page, "orders-desktop")
  await page.setViewportSize({ width: 840, height: 900 })
  await expect(table.getByRole("button", { name: /Show details for SO-000021/ })).toHaveCount(0)
  await expect(table.getByText("Source revision")).toHaveCount(0)
  await expect(table.getByText("10-12-2026", { exact: true })).toHaveCSS("white-space", "nowrap")
  await capture(page, "orders-tablet")
  await page.setViewportSize({ width: 360, height: 850 })
  const cards = page.getByRole("list", { name: /Sales orders/i })
  await expect(cards.getByText("Source revision")).toHaveCount(0)
  await expect(cards.getByText("9", { exact: true })).toHaveCount(0)
  await expect(cards.getByText("10-12-2026", { exact: true })).toBeVisible()
  await expect(cards.getByText("Alex Taylor")).toBeVisible()
  await expect(cards.getByText("Not recorded", { exact: true }).first()).toBeVisible()
  await expect(cards.getByRole("link", { name: quotes[0].title })).toHaveAttribute("href", "/sales-orders/first")
  await capture(page, "orders-mobile")
  await page.getByRole("button", { name: "Order status" }).click()
  await page.getByRole("menuitemradio", { name: "Draft" }).click()
  await expect(cards.getByRole("link")).toHaveCount(1)
  await expect(cards.getByText("JPY 74,000")).toBeVisible()
  expect(queries.at(-1)?.get("status")).toBe("DRAFT")
  const calls = queries.length
  await page.getByRole("button", { name: "Refresh" }).click()
  await expect.poll(() => queries.length).toBeGreaterThan(calls)
  expect(queries.at(-1)?.get("status")).toBe("DRAFT")
  expect(writes).toEqual([])
})

test("order pagination works without revision details and search starts on page one", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  const { queries, writes } = await preview(page, "/sales-orders", "pages")
  await expect(page.getByRole("button", { name: /Show details for SO-1 ·/ })).toHaveCount(0)
  await page.getByRole("button", { name: "Next page" }).click()
  await expect(page.getByRole("link", { name: "Order 21" })).toBeVisible()
  await expect(page.getByText("Source revision")).toHaveCount(0)
  await page.getByLabel("Search orders").fill("Order 12")
  await expect(page.getByRole("link", { name: "Order 12" })).toBeVisible()
  expect(queries.at(-1)?.get("page")).toBe("1")
  expect(writes).toEqual([])
})

test("quotation lists show amounts without version metadata", async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 840 })
  const { writes } = await preview(page, "/crm/quotations")
  const table = page.getByRole("table", { name: "Quotations" })
  await expect(table.getByText("INR 1,250,000.00")).toBeVisible()
  await expect(table.getByRole("columnheader", { name: "Consideration" })).toHaveCSS("text-align", "right")
  await expect(table.getByRole("columnheader", { name: "Version" })).toHaveCount(0)
  await capture(page, "quotations-desktop")
  await page.setViewportSize({ width: 320, height: 800 })
  const cards = page.getByRole("list", { name: "Quotations" })
  await expect(cards.getByText("9", { exact: true })).toHaveCount(0)
  await expect(cards.getByText("INR 1,250,000.00")).toBeVisible()
  await expect(cards.getByRole("link", { name: quotes[0].title })).toHaveAttribute("href", "/crm/quotations/garden")
  await capture(page, "quotations-mobile")
  await page.getByLabel(/Search quotations/i).fill("Lake")
  await expect(cards.getByRole("link")).toHaveCount(1)
  await expect(cards.getByText("JPY 74,000", { exact: true })).toBeVisible()
  await page.getByLabel(/Search quotations/i).fill("absent")
  await expect(page.getByText(/or payment plans yet/i)).toBeVisible()
  expect(writes).toEqual([])
})

for (const kind of ["upcomingInstalments", "undatedInstalments"] as const) {
  test(kind + " retain separate instalments linked to the parent quotation", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 820 })
    const url = datasetHref({ kind, from: "2026-12-01", through: "2026-12-18" })
    const { queries, writes } = await preview(page, url)
    const cards = page.getByRole("list", { name: /instalments/i })
    await expect(cards.getByText("Booking deposit")).toBeVisible()
    await expect(cards.getByText("Final instalment")).toBeVisible()
    await expect(cards.getByText("INR 250,000.00")).toBeVisible()
    await expect(cards.getByText("INR 1,000,000.00")).toBeVisible()
    await expect(cards.getByText(kind === "undatedInstalments" ? "Undated" : "22-12-2026")).toHaveCount(2)
    const links = cards.getByRole("link", { name: quotes[0].title })
    await expect(links).toHaveCount(2)
    for (const link of await links.all()) await expect(link).toHaveAttribute("href", "/crm/quotations/garden")
    await expect(page.getByRole("link", { name: "Clear dashboard selection" })).toHaveAttribute("href", "/crm/quotations")
    await capture(page, kind)
    await page.setViewportSize({ width: 768, height: 920 })
    const table = page.getByRole("table", { name: /instalments/i })
    await expect(table.getByText(kind === "undatedInstalments" ? "Undated" : "22-12-2026").first()).toHaveCSS("white-space", "nowrap")
    await capture(page, kind + "-tablet")
    await page.getByLabel(/Search quotations/i).fill("Garden")
    await expect.poll(() => queries.at(-1)?.get("q")).toBe("Garden")
    expect(queries.at(-1)?.get("dataset")).toBe(new URL(url, "http://localhost").searchParams.get("dataset"))
    expect(writes).toEqual([])
  })
}

test("read-only templates keep archive filter and hide creation", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 820 })
  const { queries, writes } = await preview(page, "/crm/configuration/quotation-templates", "readonly")
  const templates = page.getByRole("list", { name: /quotation templates/i })
  await expect(templates.getByText("Project standard")).toBeVisible()
  await expect(page.getByRole("link", { name: "New template" })).toHaveCount(0)
  await page.getByRole("button", { name: "Template status" }).click()
  await page.getByRole("menuitemradio", { name: "Archived templates" }).click()
  await expect(templates.getByRole("link", { name: "Previous layout" })).toHaveAttribute("href", "/crm/configuration/quotation-templates/standard")
  expect(queries.at(-1)?.get("archived")).toBe("true")
  await capture(page, "templates-mobile")
  expect(writes).toEqual([])
})

test("opportunity sales documents stay scoped to the opportunity", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 })
  const { writes } = await preview(page, "/crm/opportunities/deal")
  await page.getByRole("tab", { name: "Sales documents" }).click()
  const cards = page.getByRole("list", { name: "Quotations" })
  await expect(cards.getByRole("link")).toHaveCount(1)
  await expect(cards.getByRole("link", { name: quotes[0].title })).toHaveAttribute("href", "/crm/quotations/garden")
  await expect(page.locator('a[href="/crm/quotations/new?opportunityId=deal"]')).toBeVisible()
  await capture(page, "opportunity-quotations")
  expect(writes).toEqual([])
})
