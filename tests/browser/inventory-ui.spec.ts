import { test, expect, type Page } from "@playwright/test"

const category = { id: "cat", name: "Equipment", description: "Reusable equipment", status: "ACTIVE", sortOrder: 0 }
const supplier = { id: "sup", name: "Acme Supplies", contactPerson: "Alex", email: "alex@example.test", phone: "", city: "Pune", state: "Maharashtra", country: "India", status: "ACTIVE", leadTimeDays: 3, isTaxRegistered: false, taxRegistrationType: null, taxRegistrationNumber: null, notes: "Keep these existing notes." }
const product = { office: { id: "office", name: "Main office", companyName: "QA business", active: true }, officeId: "office", stockVersion: 1, id: "prod", name: "Test product", sku: "STOCK-01", description: "Product description", unit: "unit", category, status: "ACTIVE", costPriceCents: 10000, mrpCents: 15000, onHandQty: 5, reorderPoint: 2, reorderQty: 10, isPhysical: true, taxIds: [], supplierLinks: [{ supplierId: "sup", supplierName: supplier.name, supplierSku: "A1", supplierCostCents: 9500, minOrderQty: 2, leadTimeDays: 3, isPreferred: true }] }
const purchase = { office: { id: "office", name: "Main office", companyName: "QA business", active: true }, id: "po", orderNumber: "PO-TEST", supplier, status: "ORDERED", orderDate: "2026-10-03", expectedDate: "2026-10-10", notes: "Deliver to office", subtotalCents: 20000, taxCents: 0, totalCents: 20000, items: [{ id: "line", product, quantity: 2, receivedQty: 0, unitCostCents: 10000, lineTaxCents: 0, lineTotalCents: 20000 }] }

async function fixture(page: Page, total = 1) {
  const writes: { path: string; method: string; body: Record<string, unknown> }[] = []
  const queries: URL[] = []
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url()), path = url.pathname, method = route.request().method()
    if (method !== "GET") {
      writes.push({ path, method, body: method === "DELETE" ? {} : route.request().postDataJSON() })
      return route.fulfill({ json: { item: { id: "saved" } } })
    }
    queries.push(url)
    if (path === "/api/workspace/office") return route.fulfill({ json: { creationOffice: { id: "office" }, version: 1 } })
    if (path === "/api/inventory/office-choices") return route.fulfill({ json: { items: [purchase.office], selected: purchase.office, total: 1, totalPages: 1 } })
    if (path === "/api/modules") return route.fulfill({ json: { permissions: null, modules: [{ key: "inventory", enabled: true, allowed: true }] } })
    if (path.startsWith("/api/settings")) return route.fulfill({ json: { settings: { currency: "INR", locale: "en-IN", dateFormat: "dd/MM/yyyy", timeZone: "Asia/Kolkata" } } })
    const rows = path.endsWith("/products") ? [product] : path.endsWith("/suppliers") ? [supplier] : path.endsWith("/categories") ? [category] : path.endsWith("/purchases") ? [purchase] : []
    return route.fulfill({ json: { office: { id: "office", name: "Main office", companyName: "QA business", active: true }, items: rows, total: rows.length ? total : 0, page: Number(url.searchParams.get("page") || 1), totalPages: Math.ceil(total / 10), pageSize: 10 } })
  })
  return { writes, queries }
}

async function choose(page: Page, id: string, label: string) {
  await page.locator(`#${id}`).click()
  await page.getByRole("option", { name: label, exact: true }).click()
}

test("category records separate viewing/editing, confirm discard/delete, and reset pagination on filters", async ({ page }) => {
  const { writes, queries } = await fixture(page, 21)
  await page.goto("/inventory/categories")
  await page.getByRole("button", { name: "Equipment", exact: true }).click()
  await expect(page.getByRole("dialog").getByText("Reusable equipment", { exact: true })).toBeVisible()
  await expect(page.getByRole("dialog").getByRole("textbox")).toHaveCount(0)
  await page.getByRole("button", { name: "Edit details" }).click()
  await page.getByLabel("Name", { exact: true }).fill("Unsaved change")
  await page.getByRole("button", { name: "Cancel", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Discard unsaved changes?" })).toBeVisible()
  await page.getByRole("button", { name: "Keep editing" }).click()
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Unsaved change")
  await page.getByRole("button", { name: "Cancel", exact: true }).click()
  await page.getByRole("button", { name: "Discard changes" }).click()
  expect(writes).toHaveLength(0)
  await page.getByRole("button", { name: "Next page" }).click()
  await expect(page.getByText("Page 2 of 3", { exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Status filter" }).click()
  await page.getByRole("menuitemradio", { name: "Inactive", exact: true }).click()
  await expect.poll(() => queries.filter(url => url.pathname.endsWith("/categories")).at(-1)?.searchParams.get("status")).toBe("INACTIVE")
  expect(queries.filter(url => url.pathname.endsWith("/categories")).at(-1)?.searchParams.get("page")).toBe("1")
  await page.getByRole("button", { name: "Next page" }).click()
  await expect(page.getByText("Page 2 of 3", { exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Rows per page" }).click()
  await page.getByRole("menuitemradio", { name: "20 / page", exact: true }).click()
  await expect.poll(() => queries.filter(url => url.pathname.endsWith("/categories")).at(-1)?.searchParams.get("pageSize")).toBe("20")
  expect(queries.filter(url => url.pathname.endsWith("/categories")).at(-1)?.searchParams.get("page")).toBe("1")
  await page.getByRole("button", { name: "Record actions" }).click()
  await page.getByRole("menuitem", { name: "Delete", exact: true }).click()
  expect(writes).toHaveLength(0)
  await page.getByRole("button", { name: "Cancel", exact: true }).click()
  await page.getByRole("button", { name: "Record actions" }).click()
  await page.getByRole("menuitem", { name: "Delete", exact: true }).click()
  await page.getByRole("button", { name: "Delete", exact: true }).click()
  await expect.poll(() => writes.length).toBe(1)
  expect(writes[0].method).toBe("DELETE")
  await page.screenshot({ path: test.info().outputPath("inventory-categories-desktop.png"), fullPage: true, animations: "disabled" })
})

test("product editor uses shared sections, retains links and fits a mobile screen", async ({ page }) => {
  const { writes, queries } = await fixture(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/inventory")
  await page.getByRole("button", { name: "Test product", exact: true }).click()
  await page.getByRole("tab", { name: "Pricing and stock", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Pricing and stock", exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Edit details" }).click()
  await expect(page.locator("#product-category")).toContainText("Equipment")
  await expect(page.locator("#supplier-0")).toContainText("Acme Supplies")
  await expect(page.locator("select:visible")).toHaveCount(0)
  await page.getByLabel("Product name", { exact: true }).fill("Updated product")
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await expect.poll(async () => (await page.getByRole("dialog", { name: "Edit product" }).boundingBox())?.x).toBe(0)
  const footer = await page.getByRole("button", { name: "Save changes", exact: true }).boundingBox()
  expect(footer!.y + footer!.height).toBeLessThanOrEqual(844)
  expect(footer!.x + footer!.width).toBeLessThanOrEqual(390)
  await page.screenshot({ path: test.info().outputPath("inventory-product-mobile.png"), fullPage: true, animations: "disabled" })
  await page.getByRole("button", { name: "Save changes", exact: true }).click()
  await expect.poll(() => writes.length).toBe(1)
  expect(writes[0].body.name).toBe("Updated product")
  expect(writes[0].body.categoryId).toBe("cat")
  expect(writes[0].body.supplierLinks).toEqual([{ supplierId: "sup", supplierSku: "A1", supplierCostCents: 9500, minOrderQty: 2, leadTimeDays: 3, isPreferred: true }])
  expect(queries.some(url => url.pathname.endsWith("/suppliers") && url.searchParams.get("pageSize") === "100")).toBe(false)
})

test("supplier view and editor retain saved notes and dropdown selections", async ({ page }) => {
  const { writes } = await fixture(page)
  await page.goto("/inventory/suppliers")
  await page.getByRole("button", { name: "Acme Supplies", exact: true }).click()
  await page.getByRole("tab", { name: "Notes", exact: true }).click()
  await expect(page.getByText("Keep these existing notes.", { exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Edit details" }).click()
  await page.getByRole("dialog").getByRole("tab", { name: "Address and notes", exact: true }).click()
  await expect(page.getByRole("textbox", { name: "Notes", exact: true })).toHaveValue("Keep these existing notes.")
  await page.getByRole("dialog").getByRole("tab", { name: "Contact and ordering", exact: true }).click()
  await page.getByLabel("Contact person", { exact: true }).fill("New contact")
  await expect(page.locator("select:visible")).toHaveCount(0)
  await page.getByRole("button", { name: "Save changes", exact: true }).click()
  await expect.poll(() => writes.length).toBe(1)
  expect(writes[0].body.notes).toBe("Keep these existing notes.")
  expect(writes[0].body.country).toBe("India")
  expect(writes[0].body.state).toBe("Maharashtra")
})

test("purchase order details, stock confirmation and creation preserve quantities and prices", async ({ page }) => {
  const { writes } = await fixture(page)
  await page.goto("/inventory/purchases")
  await page.getByRole("button", { name: "PO-TEST", exact: true }).click()
  await expect(page.getByText("03/10/2026", { exact: true })).toHaveCount(2)
  await expect(page.getByRole("heading", { name: "Totals", exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Mark as received", exact: true }).click()
  expect(writes).toHaveLength(0)
  await page.getByRole("button", { name: "Receive stock", exact: true }).click()
  await expect.poll(() => writes.length).toBe(1)
  expect(writes[0].body).toEqual({ status: "RECEIVED" })
  await page.getByRole("button", { name: "New PO", exact: true }).click()
  await choose(page, "po-supplier", "Acme Supplies")
  await page.getByRole("dialog").getByRole("tab", { name: "Order items", exact: true }).click()
  await choose(page, "po-item-product-0", "Test product")
  await page.getByLabel("Qty", { exact: true }).fill("3")
  await page.getByLabel("Unit cost", { exact: true }).fill("25.50")
  await page.getByRole("button", { name: "Create purchase order", exact: true }).click()
  await expect.poll(() => writes.length).toBe(2)
  expect(writes[1].body.items).toEqual([{ productId: "prod", quantity: 3, unitCostCents: 2550 }])
  expect(writes[1].body.supplierId).toBe("sup")
})

test("active status, shared table and focused form controls retain their labels", async ({ page, baseURL }, info) => {
  test.skip(baseURL !== "http://127.0.0.1:3012", "Uses intercepted local inventory fixtures")
  const { writes } = await fixture(page)
  await page.goto("/inventory/categories")
  const table = page.getByRole("table")
  await expect(table.getByText("Active", { exact: true })).toHaveAttribute("data-tone", "success")
  await expect(table.getByRole("columnheader").first()).toHaveCSS("padding-left", "12px")
  await page.getByRole("button", { name: "Equipment", exact: true }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByText("Active", { exact: true })).toHaveAttribute("data-tone", "success")
  await page.getByRole("button", { name: "Edit details" }).click()
  const name = page.getByLabel("Name", { exact: true })
  await name.focus()
  await expect(name).toBeFocused()
  await expect(name).toHaveCSS("height", "36px")
  await page.evaluate(() => document.documentElement.classList.remove("dark"))
  await page.screenshot({ path: info.outputPath("inventory-fields-light.png"), animations: "disabled" })
  expect(writes).toHaveLength(0)
})

test("phone inventory lists keep sorting, stock details and existing record menus", async ({ page, baseURL }, info) => {
  test.skip(baseURL !== "http://127.0.0.1:3012", "Only run against the isolated preview.")
  const { writes, queries } = await fixture(page)
  await page.setViewportSize({ width: 360, height: 820 })
  for (const [path, label, title, action] of [
    ["/inventory", "Products", product.name, "Edit"],
    ["/inventory/categories", "Categories", category.name, "Edit"],
    ["/inventory/suppliers", "Suppliers", supplier.name, "Edit"],
    ["/inventory/purchases", "Purchase orders", purchase.orderNumber, "Mark as received"],
  ]) {
    await page.goto(path)
    const list = page.getByRole("list", { name: label })
    await expect(list.getByRole("button", { name: title, exact: true })).toBeVisible()
    if (path === "/inventory") {
      await page.getByRole("button", { name: "SKU", exact: true }).click()
      await expect.poll(() => queries.some(url => url.searchParams.get("sort") === "sku")).toBe(true)
      await expect(list).toContainText(product.sku)
      await expect(list).toContainText("On hand")
      await list.getByRole("button", { name: "Show details for Test product" }).click()
      await expect(list).toContainText("2/10")
      await expect(list).toContainText("Suppliers")
    }
    if (path === "/inventory/suppliers") await expect(list.getByText("Phone", { exact: true }).locator("..").locator("dd")).toHaveText("—")
    if (path === "/inventory/purchases") {
      await expect(list).toContainText(purchase.office.name)
      await expect(list).toContainText(supplier.name)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.locator("main").screenshot({ path: info.outputPath(label.toLowerCase().replace(" ", "-") + "-mobile.png"), animations: "disabled" })
    await list.getByRole("button", { name: "Record actions" }).click()
    await expect(page.getByRole("menuitem", { name: action, exact: true })).toBeEnabled()
    await page.keyboard.press("Escape")
    await list.getByRole("button", { name: title, exact: true }).click()
    await expect(page.getByRole("dialog")).toBeVisible()
  }
  expect(writes).toEqual([])
})
