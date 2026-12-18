import { expect, test, type Page } from "@playwright/test"
import { moduleKeys, moduleSettings } from "../../platform/modules"

const contact = { id: "alex", name: "Alex Taylor", email: "alex.taylor@example.test", phone: "+91 00000 00001", archived: false, canEdit: true, version: 1 }
const company = { ...contact, id: "park", name: "Park View Properties", email: "purchasing.team@example.test" }
const call = { id: "call", title: "Discuss the booking", type: "CALL", activityTypeName: "Call", contact,
  status: "COMPLETED", priority: 2, dueOn: "2026-12-10", startsAt: "2026-12-10T06:00:00Z", assignee: { name: "Robin Shah" },
  completedAt: "2026-12-10T06:10:00Z", outcome: "CONNECTED", planLaunch: { planName: "Buyer follow-up" }, planPosition: 1 }
const task = { ...call, id: "visit", type: "MEETING", activityTypeName: "Site visit", title: "Walk through Garden Square",
  priority: 3, startsAt: null, dueOn: "2026-12-20", status: "OPEN", completedAt: null, outcome: null, planLaunch: null }

async function preview(page: Page, path: string, readOnly = false) {
  const queries: URLSearchParams[] = [], writes: string[] = []
  await page.route("**/api/**", async route => {
    const request = route.request(), { pathname, searchParams } = new URL(request.url())
    const json = (data: unknown) => route.fulfill({ json: data })
    const list = (items: unknown[]) => ({ items, total: items.length, page: 1, pageSize: 20, totalPages: 1, timeZone: "Asia/Kolkata" })
    if (request.method() !== "GET") { writes.push(pathname); return route.abort() }
    if (pathname === "/api/modules") return json({ modules: moduleSettings(moduleKeys.map(key => ({ key, enabled: true, allowed: true }))),
      permissions: readOnly ? ["contacts.read", "accounts.read", "activities.read"] : null })
    if (pathname === "/api/settings/display") return json({ settings: { locale: "en-IN", dateFormat: "dd-MM-yyyy", timeZone: "Asia/Kolkata", currency: "INR" } })
    if (pathname === "/api/settings/terminology") return json({ labels: {} })
    if (pathname === "/api/crm/contacts/alex") return json({ ...contact, canEdit: !readOnly })
    if (pathname === "/api/crm/contacts/alex/accounts") return json(list([company]))
    if (pathname === "/api/crm/contacts/alex/related") {
      const kind = searchParams.get("kind"), source = kind === "documents" && !searchParams.has("sourceId")
      const row = { id: "example", title: source ? "Order 101" : kind === "documents" ? "Allotment letter" : "Garden Square enquiry",
        href: source || kind === "documents" ? "/sales-orders/101" : "/crm/enquiries/example", status: source ? "CONFIRMED" : "QUALIFIED",
        reference: "Garden Square · Plot 204", relationship: "Primary customer", responsible: "Robin Shah", context: "Property sales", createdAt: "2026-12-01T05:00:00Z" }
      return json({ ...list([row]), groups: ["enquiries", "documents"], kind, mode: source ? "sources" : "records" })
    }
    if (pathname === "/api/crm/work") {
      queries.push(searchParams)
      const state = searchParams.get("state")
      return json(list([task, call].filter(item => (state === "all" || state === item.status.toLowerCase()) &&
        (!searchParams.has("type") || searchParams.get("type") === item.type) && item.title.includes(searchParams.get("q") || ""))))
    }
    if (pathname === "/api/crm/contacts" || pathname === "/api/crm/accounts") {
      queries.push(searchParams)
      const row = pathname.endsWith("contacts") ? contact : company
      if (searchParams.has("archived")) return json(list([{ ...row, id: "archived", name: "Archived example" }]))
      return json(list([row, { ...row, id: "long", name: "East Court Development Partners", email: "commercial.operations.and.contracts.department@example.test", phone: null }]
        .filter(item => item.name.includes(searchParams.get("q") || ""))))
    }
    return json(list([]))
  })
  await page.goto(path)
  await page.evaluate(() => document.documentElement.classList.remove("dark"))
  return { queries, writes }
}

async function capture(page: Page, name: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
    [...document.querySelectorAll("main table, main ul[aria-label], main dd")].every(el =>
      el.scrollWidth <= el.clientWidth + 1 && el.parentElement!.scrollWidth <= el.parentElement!.clientWidth + 1)
  )).toBe(true)
  await page.locator("main").screenshot({ path: test.info().outputPath(name + ".png"), animations: "disabled" })
}

for (const [kind, row] of [["contacts", contact], ["accounts", company]] as const) {
  test(kind + " keep search, links and archive filters on narrow screens", async ({ page }) => {
    await page.setViewportSize({ width: 1360, height: 850 })
    const { queries, writes } = await preview(page, "/crm/" + kind)
    await expect(page.getByRole("table").getByText(row.email)).toBeVisible()
    await capture(page, kind + "-desktop")
    await page.setViewportSize({ width: 320, height: 780 })
    const cards = page.getByRole("list").filter({ hasText: row.name })
    await expect(cards.getByRole("link", { name: row.name })).toHaveAttribute("href", "/crm/" + kind + "/" + row.id)
    await expect(cards.getByText(row.phone)).toBeVisible()
    await expect(cards.getByText("commercial.operations.and.contracts.department@example.test")).toBeVisible()
    await capture(page, kind + "-mobile")
    const search = page.getByPlaceholder(/^Search/)
    await search.fill("East")
    await expect(page.getByText(row.email)).toHaveCount(0)
    await expect.poll(() => queries.at(-1)?.get("q")).toBe("East")
    await search.fill("")
    await expect(cards.getByText(row.email)).toBeVisible()
    await page.getByRole("button", { name: /filter$/i }).click()
    await page.getByRole("menuitemradio", { name: /^Archived/ }).click()
    await expect(page.getByRole("link", { name: "Archived example" })).toBeVisible()
    expect(queries.at(-1)?.get("archived")).toBe("true")
    expect(writes).toEqual([])
  })
}

test("completed calls keep outcomes, plan steps and times across widths", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  const { queries, writes } = await preview(page, "/crm/activities?state=completed&type=CALL&scope=visible")
  const table = page.getByRole("table", { name: "Activities" })
  await expect(table.getByText("Connected")).toBeVisible()
  await expect(table.getByText(/11:30/)).toBeVisible()
  await expect(page.getByRole("button", { name: "Export CSV" })).toBeEnabled()
  await capture(page, "calls-desktop")
  await page.setViewportSize({ width: 840, height: 900 })
  await table.getByRole("button", { name: "Show details for " + call.title }).click()
  await expect(table.getByText("Normal")).toBeVisible()
  await capture(page, "calls-tablet")
  await page.setViewportSize({ width: 360, height: 850 })
  const cards = page.getByRole("list", { name: "Activities" })
  await expect(cards.getByText(/11:30/)).toBeVisible()
  await expect(cards.getByText("Connected")).toBeVisible()
  await expect(cards.getByText("Buyer follow-up · Step 2")).toBeVisible()
  await expect(cards.getByRole("link", { name: call.title })).toHaveAttribute("href", "/crm/activities/call")
  await capture(page, "calls-mobile")
  await page.getByPlaceholder(/^Search activities/).fill("absent")
  await expect(page.getByText(/No activities match these filters/)).toBeVisible()
  expect(queries.at(-1)?.get("type")).toBe("CALL")
  expect(queries.at(-1)?.get("scope")).toBe("visible")
  expect(writes).toEqual([])
})

test("mixed activities retain completed call information and all-day scheduling", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 840 })
  const { queries, writes } = await preview(page, "/crm/activities")
  const cards = page.getByRole("list", { name: "Activities" })
  await expect(cards.getByText(/All day/)).toBeVisible()
  await page.getByRole("button", { name: "Activity status" }).click()
  await page.getByRole("menuitemradio", { name: "All statuses" }).click()
  await expect(cards.getByText(/Connected · Completed/)).toBeVisible()
  await expect(cards.getByText("High")).toBeVisible()
  await expect(cards.getByText("Site visit")).toBeVisible()
  await capture(page, "activities-mobile")
  expect(queries.at(-1)?.get("state")).toBe("all")
  expect(writes).toEqual([])
})

test("contact tabs keep related links, documents, companies and scoped activities", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 880 })
  const { queries, writes } = await preview(page, "/crm/contacts/alex")
  await page.getByRole("tab", { name: "Related records" }).click()
  await expect(page.getByRole("link", { name: "Garden Square enquiry" })).toHaveAttribute("href", "/crm/enquiries/example")
  await page.getByRole("button", { name: "Show details for Garden Square enquiry" }).click()
  await expect(page.getByText("Property sales")).toBeVisible()
  await capture(page, "contact-related")
  await page.getByRole("button", { name: "Related record type" }).click()
  await page.getByRole("menuitemradio", { name: "Issued documents" }).click()
  await expect(page.getByRole("button", { name: "View documents" })).toBeVisible()
  await capture(page, "contact-sources")
  await page.getByRole("button", { name: "View documents" }).click()
  await expect(page.getByRole("link", { name: "Allotment letter" })).toBeVisible()
  await page.getByRole("button", { name: "Back to sources" }).click()
  await expect(page.getByRole("link", { name: "Order 101" })).toBeVisible()
  await page.getByRole("tab", { name: /Companies|Business accounts/ }).click()
  await expect(page.getByRole("link", { name: company.name })).toHaveAttribute("href", "/crm/accounts/park")
  await capture(page, "contact-companies")
  await page.getByRole("button", { name: "Unlink", exact: true }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click()
  await page.getByRole("tab", { name: "Activities" }).click()
  const cards = page.getByRole("list", { name: "Activities" })
  await expect(cards.getByText(task.title)).toBeVisible()
  await expect(cards.getByText(contact.name)).toHaveCount(0)
  expect(queries.at(-1)?.get("contactId")).toBe("alex")
  await capture(page, "contact-activities")
  await page.setViewportSize({ width: 1360, height: 900 })
  const table = page.getByRole("table", { name: "Activities" })
  await expect(table.getByText(task.title)).toBeVisible()
  await expect(table.getByText(contact.name)).toHaveCount(0)
  expect(writes).toEqual([])
})

test("read-only contact keeps links without unlink controls", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  const { writes } = await preview(page, "/crm/contacts/alex", true)
  await page.getByRole("tab", { name: /Companies|Business accounts/ }).click()
  await expect(page.getByRole("link", { name: company.name })).toBeVisible()
  await expect(page.getByRole("button", { name: "Unlink" })).toHaveCount(0)
  expect(writes).toEqual([])
})
