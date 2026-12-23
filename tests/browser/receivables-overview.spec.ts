import { expect, test, type Page } from "@playwright/test"
import { moduleKeys, moduleSettings } from "../../platform/modules"

const path = "/sales-orders/receivables"
const listName = "Receivables by order"
const inr = { currency: "INR", orders: 3, total: "2725000", paid: "1375000", outstanding: "1350000", overdue: "250000",
  current: "1000000", days1to30: "250000", days31to60: "0", days61to90: "0", days91plus: "0", unscheduled: "100000" }
const jpy = { ...inr, currency: "JPY", orders: 1, total: "400000", paid: "0", outstanding: "400000", overdue: "0", current: "400000", days1to30: "0", unscheduled: "0" }
const orders = [
  { orderId: "test", title: "Garden Square · 204", customerName: "Sample buyer", currency: "INR", total: "2000000", paid: "750000",
    outstanding: "1250000", overdue: "250000", nextDue: "2026-12-01", pendingCharges: true },
  { orderId: "east", title: "East Court · 32", customerName: "Example Estates", currency: "INR", total: "600000", paid: "500000",
    outstanding: "100000", overdue: "0", nextDue: null },
  { orderId: "lake", title: "Lake View · 12", customerName: "Sample customer", currency: "INR", total: "125000", paid: "125000",
    outstanding: "0", overdue: "0", nextDue: null, pendingCharges: true },
  { orderId: "bay", title: "Bay House · 48", customerName: "Example Group", currency: "JPY", total: "400000", paid: "0",
    outstanding: "400000", overdue: "0", nextDue: "2026-12-18" },
]

async function preview(page: Page, mode: "default" | "pages" | "denied" | "failure" = "default") {
  const queries: URLSearchParams[] = []
  const writes: string[] = []
  await page.route("**/api/**", async route => {
    const request = route.request(), { pathname, searchParams } = new URL(request.url())
    const json = (data: unknown, status = 200) => route.fulfill({ json: data, status })
    if (request.method() !== "GET") { writes.push(pathname); return json({}, 403) }
    if (pathname === "/api/modules") return json({ modules: moduleSettings(moduleKeys.map(key => ({ key, enabled: true, allowed: true }))),
      permissions: mode === "denied" ? ["salesOrders.read"] : null })
    if (pathname === "/api/settings/display") return json({ settings: { locale: "en-IN", dateFormat: "dd-MM-yyyy", timeZone: "Asia/Kolkata", currency: "INR" } })
    if (pathname === "/api/settings/terminology") return json({ labels: {} })
    if (pathname !== "/api/receivables") return json({ items: [] })
    queries.push(searchParams)
    if (mode === "failure" && queries.length === 1) return json({ error: "Report unavailable" }, 503)
    const current = Number(searchParams.get("page"))
    const base = { today: "2026-12-18", page: current, pageSize: 20, currencies: ["INR", "JPY"], canFilterOrigin: false }
    if (searchParams.get("q") === "no results") return json({ ...base, items: [], summaries: [], total: 0, totalPages: 1 })
    if (mode === "pages") {
      const items = Array.from({ length: current === 1 ? 20 : 1 }, (_, i) => ({ ...orders[1], orderId: current + "-" + i, title: "Order " + (20 * (current - 1) + i + 1) }))
      return json({ ...base, items, total: 21, totalPages: 2, summaries: [{ ...inr, orders: 21, total: "12600000", paid: "10500000", outstanding: "2100000",
        overdue: "0", current: "0", days1to30: "0", unscheduled: "2100000" }] })
    }
    if (searchParams.get("status") === "SETTLED") return json({ ...base, items: [{ ...orders[2], pendingCharges: false }], total: 1, totalPages: 1,
      summaries: [{ ...inr, orders: 1, total: "125000", paid: "125000", outstanding: "0", overdue: "0", current: "0", days1to30: "0", unscheduled: "0" }] })
    if (searchParams.get("q") === "long") return json({ ...base, items: [{ ...orders[3], title: "Project-" + "A".repeat(120), customerName: "B".repeat(120) }], total: 1, totalPages: 1, summaries: [jpy] })
    const yen = searchParams.get("currency") === "JPY"
    return json({ ...base, summaries: yen ? [jpy] : [inr, jpy], items: yen ? [orders[3]] : orders, total: yen ? 1 : 4, totalPages: 1 })
  })
  await page.goto(path)
  return { queries, writes }
}

const select = async (page: Page, field: string, name: string) => {
  await page.getByRole("button", { name: field, exact: true }).click()
  await page.getByRole("menuitemradio", { name, exact: true }).click()
}

async function capture(page: Page, name: string) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
    [...document.querySelectorAll("main table, main ul")].every(el => el.parentElement!.scrollWidth <= el.parentElement!.clientWidth + 1)
  )).toBe(true)
  // Multi-word statuses may wrap between words, including when two badges share a cell.
  const splitWords = await page.locator("main [data-tone]").evaluateAll(badges => {
    const range = document.createRange()
    return badges.flatMap(badge => Array.from(badge.textContent.matchAll(/\S+/g), word => {
      range.setStart(badge.firstChild!, word.index)
      range.setEnd(badge.firstChild!, word.index + word[0].length)
      return range.getClientRects().length > 1 ? word[0] : ""
    }).filter(Boolean))
  })
  expect(splitWords).toEqual([])
  await page.locator("main").screenshot({ path: test.info().outputPath(name + ".png"), animations: "disabled" })
}

test("receivables resize without losing amounts, pending charges or order links", async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 1100 })
  const { queries, writes } = await preview(page)
  await page.evaluate(() => document.documentElement.classList.remove("dark"))
  const table = page.getByRole("table", { name: listName })
  const row = table.getByRole("row").filter({ hasText: orders[0].title })
  await expect(row.getByText("Overdue", { exact: true })).toBeVisible()
  await expect(row.getByText("Unconfirmed charges")).toBeVisible()
  await expect(table.getByText("Settled", { exact: true })).toHaveCount(0)
  await expect(table.getByText("Unscheduled")).toBeVisible()
  await expect(table.getByText("Due today")).toBeVisible()
  await expect(row.getByText("INR 1,250,000.00")).toHaveCSS("text-align", "right")
  const summary = page.getByRole("region", { name: "INR balances" })
  await expect(summary).toContainText("INR 1,350,000.00")
  await expect(page.getByRole("region", { name: "JPY balances" })).toContainText("JPY 400,000")
  await summary.getByText("Outstanding by age").click()
  await expect(summary.getByText("1–30 days overdue")).toBeVisible()
  await capture(page, "desktop")
  await summary.getByText("Outstanding by age").click()
  await page.setViewportSize({ width: 810, height: 1040 })
  await expect(table.getByRole("columnheader", { name: "Net received" })).toHaveCount(0)
  await row.getByRole("button", { name: /Show details/ }).click()
  await expect(table.getByText("INR 750,000.00")).toBeVisible()
  await capture(page, "tablet")
  await page.setViewportSize({ width: 390, height: 844 })
  const list = page.getByRole("list", { name: listName })
  await expect(list.getByText("INR 750,000.00")).toBeVisible()
  await capture(page, "mobile")
  await page.setViewportSize({ width: 320, height: 750 })
  await page.evaluate(() => document.documentElement.classList.add("dark"))
  await capture(page, "narrow")
  await expect(list.getByRole("link", { name: orders[0].title })).toHaveAttribute("href", "/sales-orders/test")
  expect(queries).toHaveLength(1)
  expect(writes).toEqual([])
})

test("long order and customer names wrap at the tablet breakpoint and on narrow phones", async ({ page }) => {
  await preview(page)
  await page.getByLabel("Search receivables").fill("long")
  await expect(page.getByRole("link", { name: /^Project-A/ })).toBeVisible()
  for (const width of [1350, 730, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await expect(page.getByRole(width === 320 ? "list" : "table", { name: listName })).toBeVisible()
    // Include the table scroll wrapper, while excluding unrelated header help targets.
    await expect.poll(() => page.getByRole(width === 320 ? "list" : "table", { name: listName }).evaluate(el =>
      [el.parentElement!, ...el.querySelectorAll("div, li, td")]
      .filter(node => node.scrollWidth > node.clientWidth + 1)
      .map(node => [node.className, node.scrollWidth, node.clientWidth]))).toEqual([])
  }
})

test("mobile currency, category, attribution and sort filters can all be cleared", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const { queries } = await preview(page)
  const param = (name: string) => queries.at(-1)?.get(name)
  await select(page, "Balance status", "Unconfirmed charges")
  await expect.poll(() => param("status")).toBe("PENDING")
  await page.getByRole("button", { name: "Filters", exact: true }).click()
  await expect(page.getByText("Origin filters require read access to their sales sources.")).toBeVisible()
  await select(page, "Receivable category", "Sale consideration")
  await expect.poll(() => param("category")).toBe("CONSIDERATION")
  expect(param("status")).toBe("OPEN")
  await select(page, "Salesperson type", "Internal users")
  await expect.poll(() => param("responsibleType")).toBe("internal")
  await expect(page.getByRole("region", { name: "JPY balances" })).toBeVisible()
  await select(page, "Currency", "JPY")
  await page.keyboard.press("Escape")
  await expect.poll(() => param("currency")).toBe("JPY")
  await expect(page.getByRole("region", { name: "INR balances" })).toHaveCount(0)
  await select(page, "Sort receivables", "Order name")
  await expect.poll(() => param("sort")).toBe("title")
  await page.getByRole("button", { name: "Reset filters", exact: true }).click()
  await expect.poll(() => param("category")).toBeNull()
  expect(param("currency")).toBeNull()
  expect(param("responsibleType")).toBeNull()
  expect(param("sort")).toBe("overdue")
  await select(page, "Balance status", "Settled")
  await expect(page.getByRole("list", { name: listName }).getByText("Settled")).toBeVisible()
})

test("pagination retains whole-report balances and search returns to page one", async ({ page }) => {
  const { queries } = await preview(page, "pages")
  await page.getByRole("button", { name: "Next page" }).click()
  await expect(page.getByRole("link", { name: "Order 21", exact: true })).toBeVisible()
  await expect(page.getByRole("region", { name: "INR balances" })).toContainText("INR 2,100,000.00")
  await page.getByLabel("Search receivables").fill("no results")
  await expect(page.getByText(/No matching receivables/)).toBeVisible()
  expect(queries.at(-1)?.get("page")).toBe("1")
})

test("failed requests can be refreshed without showing a false empty state", async ({ page }) => {
  await preview(page, "failure")
  await expect(page.locator("main").getByRole("alert")).toHaveText("Report unavailable")
  await expect(page.getByText(/No matching receivables/)).toHaveCount(0)
  await page.getByRole("button", { name: "Refresh" }).click()
  await expect(page.getByRole("link", { name: orders[0].title })).toBeVisible()
})

test("restricted access never requests balances", async ({ page }) => {
  const { queries } = await preview(page, "denied")
  await expect(page.getByRole("heading", { name: "Access unavailable" })).toBeVisible()
  expect(queries).toHaveLength(0)
})
