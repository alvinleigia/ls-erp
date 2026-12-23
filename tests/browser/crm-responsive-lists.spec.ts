import { expect, test, type Page } from "@playwright/test"
import { moduleKeys, moduleSettings } from "../../platform/modules"

const stages = [
  { id: "open", name: "Qualified", kind: "OPEN", probability: 60, archived: false },
  { id: "lost", name: "Lost", kind: "LOST", probability: 0, archived: false },
]
const pipeline = { id: "sales", name: "Property sales", stages, archived: false }
const records = ["Garden Square · Plot 204", "Lake Road · Apartment 18", "Park View · Plot 31"].map((title, i) => ({
  id: String(i + 1), title, version: 1, contact: { name: ["Alex Taylor", "Sam Patel", "Lee Jones"][i], phone: "+91 00000 0000" + i },
  assignee: { id: "owner", name: "Robin Shah" }, account: { name: "Example Properties" }, source: "Website",
  status: i === 1 ? "CLOSED" : "QUALIFIED", lostReasonName: i === 1 ? "Budget mismatch" : "",
  targetCloseOn: "2026-12-23", expectedCloseOn: "2026-12-23", stage: stages[i % 2], stageId: stages[i % 2].id,
  probability: stages[i % 2].probability, pipelineId: pipeline.id, amount: i ? "750000" : "1250000", currency: "INR", overdueActivityCount: 2,
}))

async function openList(page: Page, kind: string, mode: "sample" | "readonly" | "pages" = "sample") {
  const queries: URLSearchParams[] = []
  const writes: string[] = []
  await page.route("**/api/**", async route => {
    const request = route.request(), { pathname, searchParams } = new URL(request.url())
    const json = (data: unknown) => route.fulfill({ json: data })
    if (request.method() !== "GET") { writes.push(pathname); return route.abort() }
    if (pathname === "/api/modules") return json({ modules: moduleSettings(moduleKeys.map(key => ({ key, enabled: true, allowed: true }))),
      permissions: mode === "readonly" ? ["enquiries.read", "opportunities.read", "pipelines.read"] : null })
    if (pathname === "/api/settings/display") return json({ settings: { locale: "en-IN", dateFormat: "dd-MM-yyyy", timeZone: "Asia/Kolkata", currency: "INR" } })
    if (pathname === "/api/settings/terminology") return json({ labels: {} })
    if (pathname === "/api/crm/lost-reasons") return json({ items: [{ id: "budget", name: "Budget mismatch", archived: false }], total: 1 })
    if (pathname === "/api/crm/pipelines") return json({ items: [pipeline], total: 1 })
    if (pathname === "/api/crm/pipelines/sales") return json(pipeline)
    if (pathname !== "/api/crm/" + kind) return json({ items: [], total: 0 })
    queries.push(searchParams)
    const current = Number(searchParams.get("page") || 1), pageSize = Number(searchParams.get("pageSize") || 20)
    const source = mode === "pages" ? Array.from({ length: 21 }, (_, i) => ({ ...records[0], id: String(i + 1), title: "Record " + (i + 1) })) : records
    const items = source.filter(row => row.title.includes(searchParams.get("q") || "") && (!searchParams.has("stageId") || searchParams.get("stageId") === row.stageId))
    return json({ items: items.slice((current - 1) * pageSize, current * pageSize), page: current, pageSize, total: items.length, totalPages: Math.ceil(items.length / pageSize) })
  })
  await page.goto("/crm/" + kind)
  if (kind === "opportunities") {
    await expect(page.getByRole("article").first()).toBeVisible()
    await page.getByRole("button", { name: "List", exact: true }).click()
    await expect(page.getByRole("article")).toHaveCount(0)
  }
  await expect(page.getByRole("link", { name: mode === "pages" ? "Record 1" : records[0].title, exact: true })).toHaveAttribute("href", "/crm/" + kind + "/1")
  return { queries, writes }
}

async function capture(page: Page, name: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
    [...document.querySelectorAll("main table, main ul")].every(el => el.parentElement!.scrollWidth <= el.parentElement!.clientWidth + 1)
  )).toBe(true)
  await page.locator("main").screenshot({ path: test.info().outputPath(name + ".png"), animations: "disabled" })
}

async function startSelection(page: Page) {
  await page.getByRole("button", { name: "Actions", exact: true }).click()
  await page.getByRole("menuitem", { name: "Assign records" }).click()
}

for (const [kind, name] of [["enquiries", "Enquiries"], ["opportunities", "Opportunities"]]) {
  test(name + " keep links, details, filters and selection when resizing", async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 950 })
    const { queries, writes } = await openList(page, kind)
    await page.evaluate(() => document.documentElement.classList.remove("dark"))
    const table = page.getByRole("table", { name })
    const cards = page.getByRole("list", { name })
    const details = page.getByRole("button", { name: "Show details for " + records[1].title })
    await expect(table.getByText("Budget mismatch")).toBeVisible()
    await expect(table.getByRole("checkbox")).toHaveCount(0)
    await expect(page.getByRole("button", { name: "Export CSV" })).toBeEnabled()
    await capture(page, kind + "-desktop")
    await page.setViewportSize({ width: 840, height: 960 })
    await expect(table.getByText("Budget mismatch")).toHaveCount(0)
    await details.click()
    await expect(table.getByText("Budget mismatch")).toBeVisible()
    await capture(page, kind + "-tablet")
    await startSelection(page)
    const first = page.getByRole("checkbox", { name: "Select " + records[0].title })
    await first.check()
    await page.setViewportSize({ width: 390, height: 850 })
    await expect(cards.getByText("Budget mismatch")).toBeVisible()
    await expect(first).toBeChecked()
    await expect(page.getByText("Select all on this page")).toBeVisible()
    await expect(cards.getByRole("link", { name: records[1].title })).toHaveAttribute("href", "/crm/" + kind + "/2")
    if (kind === "opportunities") await expect(cards.getByLabel("Move " + records[0].title + " to stage")).toBeEnabled()
    else await expect(cards.getByText(records[0].contact.phone)).toBeVisible()
    await page.getByRole("button", { name: "Assign selected" }).click()
    await expect(page.getByRole("dialog").getByText(records[0].title)).toBeVisible()
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click()
    await page.getByRole("region", { name: "Selected records" }).getByRole("button", { name: "Cancel" }).click()
    await expect(first).toHaveCount(0)
    await capture(page, kind + "-mobile")
    await page.getByRole("button", { name: "Filters", exact: true }).click()
    await expect(page.getByRole("button", { name: "Reset filters" })).toBeVisible()
    await page.getByRole("combobox", { name: "Lost reason", exact: true }).click()
    await page.getByRole("option", { name: "Budget mismatch", exact: true }).click()
    await expect.poll(() => queries.at(-1)?.get("lostReasonId")).toBe("budget")
    await page.keyboard.press("Escape")
    await page.getByPlaceholder(/^Search title/).fill("Lake")
    await expect.poll(() => queries.at(-1)?.get("q")).toBe("Lake")
    await expect(cards.getByRole("link")).toHaveCount(1)
    await expect(cards.getByText(records[1].title)).toBeVisible()
    expect(queries.at(-1)?.get("lostReasonId")).toBe("budget")
    expect(writes).toEqual([])
  })

  test(name + " remove old row links as soon as the page changes", async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 })
    await openList(page, kind, "pages")
    await expect(page.getByRole("columnheader", { name: "Lost reason" })).toHaveCount(0)
    // Inspect immediately after React commits the page change. A normal
    // retrying locator could miss the stale links during the request debounce.
    const previousLinkVisible = await page.getByRole("button", { name: "Next page" }).evaluate(async button => {
      const next = button as HTMLButtonElement
      next.click()
      await new Promise(resolve => requestAnimationFrame(resolve))
      return Array.from(document.links).some(link => link.innerText.trim() === "Record 1")
    })
    expect(previousLinkVisible).toBe(false)
    await expect(page.getByRole("link", { name: "Record 21", exact: true })).toHaveAttribute("href", "/crm/" + kind + "/21")
  })

  test(name + " select only the current page on phones", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 780 })
    const { writes } = await openList(page, kind, "pages")
    await startSelection(page)
    const selectAll = page.getByRole("checkbox", { name: "Select all records on this page" })
    await expect(page.getByText("Select all on this page")).toBeVisible()
    await selectAll.check()
    await expect(page.getByText("20 selected on this page")).toBeVisible()
    await page.getByRole("button", { name: "Next page" }).click()
    await expect(page.getByRole("link", { name: "Record 21" })).toBeVisible()
    await expect(selectAll).toHaveCount(0)
    await startSelection(page)
    await expect(selectAll).not.toBeChecked()
    await selectAll.check()
    await expect(page.getByText("1 selected on this page")).toBeVisible()
    await capture(page, kind + "-selection")
    expect(writes).toEqual([])
  })

  test(name + " respect read-only permissions on phones", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 })
    const { writes } = await openList(page, kind, "readonly")
    await expect(page.getByRole("list", { name })).toBeVisible()
    await expect(page.getByRole("button", { name: "Actions", exact: true })).toHaveCount(0)
    await expect(page.getByRole("checkbox")).toHaveCount(0)
    if (kind === "opportunities") await expect(page.getByLabel("Move " + records[0].title + " to stage")).toBeDisabled()
    expect(writes).toEqual([])
  })
}
