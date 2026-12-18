import { expect, test, type Page } from "@playwright/test"

test.beforeEach(({ baseURL }) => test.skip(baseURL !== "http://127.0.0.1:3012", "Local intercepted preview only."))

async function fixture(page: Page, canCreate = true) {
  const project = {
    id: "test", name: "Green Meadows", code: "GM-TEST", location: "Pune", parentId: null, parent: null,
    description: "Homes and gardens", lifecycle: "planning", lifecycleName: "Pre launch", categories: [],
    currency: "INR", archived: false, version: 1, canManage: true, customFields: [],
  }
  const child = { ...project, id: "garden", code: "GM-A", name: "Garden Square", parentId: project.id, pathName: "Green Meadows / Garden Square" }
  const unit = { id: "unit1", name: "Garden apartment", code: "A-01", kind: "UNIT", price: "1250000", currency: "INR", availability: "AVAILABLE", archived: false, version: 1 }
  const units = [
    { ...unit, reservationState: null, reservationBlockedReason: "phase" },
    { ...unit, id: "unit2", displayName: "Plot 202", displayCode: "B-202", reservationState: "RESERVED" },
    { ...unit, id: "unit3", name: "Villa", code: "V-03", reservationState: "ALLOCATED", price: null },
  ]
  const reads: URL[] = []
  const writes: string[] = []
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url())
    const { pathname, searchParams } = url
    if (route.request().method() !== "GET") {
      writes.push(pathname)
      return route.abort()
    }
    reads.push(url)
    const json = (data: unknown) => route.fulfill({ json: data })
    const list = (items: unknown[]) => json({ items, total: items.length, totalPages: 1, page: 1, pageSize: 20, canManage: true, canCreate })
    if (pathname === "/api/modules") return json({ permissions: null, modules: ["crm", "catalog", "realEstate"].map(key => ({ key, enabled: true, allowed: true })) })
    if (pathname === "/api/settings/display") return json({ settings: { currency: "INR", numberFormat: "US_UK", dateFormat: "dd-MM-yyyy", timeZone: "Asia/Kolkata" } })
    if (pathname === "/api/settings/terminology") return json({ labels: {} })
    if (pathname === "/api/real-estate/projects/test") return json(project)
    if (pathname === "/api/crm/custom-fields/form/project") return json([])
    if (pathname === "/api/real-estate/projects") return list(searchParams.get("parentId") === project.id ? [child] : searchParams.get("allLevels") === "true" ? [project, child] : [project])
    if (pathname === "/api/crm/opportunities") return list([{ id: "deal", title: "Garden opportunity", contact: { name: "Test buyer" }, pipeline: { name: "Sales" }, stage: { name: "New" }, assignee: { name: "Sales rep" } }])
    if (pathname === "/api/catalog/items") {
      const availability = searchParams.get("availability")
      return list(units.filter(item => (!availability || (item.reservationState || item.availability) === availability) && item.name.includes(searchParams.get("q") || "")))
    }
    return list([])
  })
  return { reads, writes }
}

async function capture(page: Page, name: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
    [...document.querySelectorAll("main table, main ul[aria-label], main dd")].every(el => el.scrollWidth <= el.clientWidth + 1 && el.parentElement!.scrollWidth <= el.parentElement!.clientWidth + 1))).toBe(true)
  await page.locator("main").screenshot({ path: test.info().outputPath(name + ".png"), animations: "disabled" })
}

test("project list retains level filters and lazy hierarchy on phones", async ({ page }) => {
  const { writes } = await fixture(page)
  await page.goto("/crm/projects")
  await expect(page.getByRole("table", { name: "Projects" })).toContainText("Green Meadows")
  await capture(page, "projects-desktop")
  await page.setViewportSize({ width: 360, height: 800 })
  const list = page.getByRole("list", { name: "Projects" })
  await expect(list.getByRole("link", { name: "Green Meadows" })).toHaveAttribute("href", "/crm/projects/test")
  await page.getByRole("button", { name: "Project levels" }).click()
  await page.getByRole("menuitemradio", { name: "All levels" }).click()
  await expect(list).toContainText("Green Meadows / Garden Square")
  await expect(page.getByRole("button", { name: "Hierarchy" })).toBeDisabled()
  await capture(page, "projects-mobile")
  await page.getByRole("button", { name: "Project levels" }).click()
  await page.getByRole("menuitemradio", { name: "Top-level projects" }).click()
  await expect(list.getByRole("listitem")).toHaveCount(1)
  await page.getByRole("button", { name: "Hierarchy" }).click()
  await page.getByRole("button", { name: "Expand Green Meadows" }).click()
  await expect(page.getByRole("link", { name: "Garden Square" })).toBeVisible()
  expect(writes).toEqual([])
})

test("subprojects, units and opportunities stay scoped to the project on mobile", async ({ page }) => {
  const { reads, writes } = await fixture(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/crm/projects/test")
  await page.getByRole("tab", { name: "Subprojects", exact: true }).click()
  await expect(page.getByRole("list", { name: "Subprojects" })).toContainText("Garden Square")
  await page.getByRole("tab", { name: "Units", exact: true }).click()
  await expect(page.getByRole("list", { name: "Units" })).toContainText("Plot 202")
  await expect(page.getByRole("link", { name: "New item" })).toHaveAttribute("href", "/catalog/new?projectId=test")
  expect(reads.some(url => url.pathname === "/api/catalog/items" && url.searchParams.get("contextId") === "test" && url.searchParams.get("extensionKey") === "realEstate")).toBe(true)
  await capture(page, "units-mobile")
  await page.getByRole("tab", { name: "Sales", exact: true }).click()
  const deals = page.getByRole("list", { name: "Opportunities" })
  await expect(deals.getByRole("link", { name: "Garden opportunity" })).toHaveAttribute("href", "/crm/opportunities/deal")
  expect(reads.some(url => url.pathname === "/api/crm/opportunities" && url.searchParams.get("projectId") === "test")).toBe(true)
  await capture(page, "project-sales-mobile")
  expect(writes).toEqual([])
})

test("catalog preserves launch restrictions, reservation states, search and availability across widths", async ({ page }) => {
  const { writes } = await fixture(page, false)
  await page.goto("/catalog")
  const table = page.getByRole("table", { name: "Sales catalog" })
  await expect(table).toContainText("Launch not open")
  await expect(page.getByRole("link", { name: "New item" })).toHaveCount(0)
  await page.evaluate(() => document.documentElement.classList.remove("dark"))
  await capture(page, "catalog-desktop")
  await page.setViewportSize({ width: 800, height: 900 })
  await expect(table).toContainText("Allocated")
  await capture(page, "catalog-tablet")
  await page.setViewportSize({ width: 360, height: 800 })
  const list = page.getByRole("list", { name: "Sales catalog" })
  await expect(list.getByText("Available", { exact: true })).toHaveAttribute("data-tone", "neutral")
  await expect(list.getByRole("link", { name: "B-202" })).toHaveAttribute("href", "/catalog/unit2")
  await expect(list).toContainText("Reserved")
  await expect(list).toContainText("Price not set")
  await expect(list).toContainText("1,250,000.00")
  await capture(page, "catalog-mobile")
  await page.getByRole("button", { name: "Availability", exact: true }).click()
  await page.getByRole("menuitemradio", { name: "Reserved" }).click()
  await expect(list.getByRole("listitem")).toHaveCount(1)
  await expect(list).toContainText("Plot 202")
  await page.getByLabel("Search catalog").fill("Missing")
  await expect(page.getByText("No catalog items found.")).toBeVisible()
  expect(writes).toEqual([])
})
