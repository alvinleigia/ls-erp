import { test, expect } from "@playwright/test"
import { cleanListLocation, rememberedListHref, readListValue, resetListPages, listValueText } from "../../lib/list-navigation"

test.beforeEach(({ baseURL }) => test.skip(baseURL !== "http://127.0.0.1:3012", "Synthetic component host only."))

test("list codecs reject invalid state and unsafe return addresses", () => {
  const initial = { pageIndex: 0, pageSize: 20 }
  for (const raw of ['null', '{"pageIndex":-1,"pageSize":20}', '{"pageIndex":4,"pageSize":500}', '{"__proto__":{},"pageIndex":4,"pageSize":20}', 'broken']) expect(readListValue(raw, initial, "pagination")).toEqual(initial)
  expect(readListValue('{"pageIndex":4,"pageSize":10}', initial, "pagination")).toEqual({ pageIndex: 4, pageSize: 10 })
  const date = new Date(2026, 9, 5)
  expect(readListValue(listValueText({ from: date }), undefined, "period", { kind: "date-range" })).toEqual({ from: date })
  for (const href of ['//evil.test/list', '/\\evil.test', '/%2f%2fevil.test', '/%252f%252fevil.test', '/auth/signin']) expect(cleanListLocation(href)).toBeNull()
  expect(cleanListLocation('/crm/enquiries?token=secret&l.crm.search=%22alex%22')).toBe('/crm/enquiries?l.crm.search=%22alex%22')
  expect(cleanListLocation('/crm/activities?due=overdue&scope=visible&assignedUserId=user&token=secret')).toBe('/crm/activities?due=overdue&scope=visible&assignedUserId=user')
  expect(rememberedListHref('/crm/enquiries', '/crm/contacts?l.crm.page=4')).toBe('/crm/enquiries')
  expect(rememberedListHref('/crm/sales?view=sales', '/crm/sales?view=team&l.crm.page=4')).toBe('/crm/sales?view=sales')
  const params = new URLSearchParams('l.parent.page=4&l.child.page-stage=6&l.other.page=3')
  resetListPages(params, ['child'], 'l.parent.search')
  expect(params.get('l.child.page-stage')).toBe('1'); expect(params.get('l.other.page')).toBe('3')
})

test("Back, save-return, reload and browser history preserve independent list controls", async ({ page }) => {
  await page.goto('/navigation-fixture')
  await page.getByLabel('Search', { exact: true }).pressSequentially('Pilot enquiry', { delay: 2 })
  await expect(page.getByLabel('Search', { exact: true })).toHaveValue('Pilot enquiry')
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('open')
  await page.getByRole('button', { name: '10 rows', exact: true }).click()
  await page.getByRole('button', { name: 'Page 5', exact: true }).click()
  await page.getByRole('button', { name: 'Related page 3', exact: true }).click()
  await page.getByRole('button', { name: 'History tab', exact: true }).click()
  const list = page.url()
  await page.getByRole('link', { name: 'Open record', exact: true }).click()
  await page.getByLabel('Draft', { exact: true }).fill('Unsaved private text')
  expect(page.url()).not.toContain('private')
  await page.getByRole('link', { name: 'Back to list', exact: true }).click()
  await expect(page.getByLabel('current page')).toHaveText('5')
  await expect(page.getByLabel('page size')).toHaveText('10')
  await expect(page.getByLabel('related page')).toHaveText('3')
  await expect(page.getByLabel('current tab')).toHaveText('history')
  await expect(page.getByLabel('Search', { exact: true })).toHaveValue('Pilot enquiry')
  await page.reload(); await expect(page.getByLabel('current page')).toHaveText('5')
  await page.getByRole('link', { name: 'Open record', exact: true }).click()
  await page.getByRole('button', { name: 'Save and return', exact: true }).click()
  await expect(page.getByLabel('current page')).toHaveText('5')
  await page.goBack(); await expect(page.getByRole('heading', { name: 'Record', exact: true })).toBeVisible()
  await page.goBack(); await expect(page.getByLabel('current page')).toHaveText('5')
  await page.goForward(); await expect(page.getByRole('heading', { name: 'Record', exact: true })).toBeVisible()
  await page.goto(list); await page.getByLabel('Search', { exact: true }).fill('Changed')
  await expect(page.getByLabel('current page')).toHaveText('1')
  await expect(page.getByLabel('related page')).toHaveText('3')
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain('Unsaved private text')
})

test("return addresses stay isolated by tenant and user; blocked storage still works", async ({ page }) => {
  await page.goto('/navigation-fixture?identity=tenant-a%3Auser-a')
  await page.getByRole('button', { name: 'Page 7', exact: true }).click()
  await page.goto('/navigation-fixture/record?identity=tenant-b%3Auser-a')
  await expect(page.getByRole('link', { name: 'Back to list', exact: true })).toHaveAttribute('href', '/navigation-fixture')
  await page.goto('/navigation-fixture/record?identity=tenant-a%3Auser-b')
  await expect(page.getByRole('link', { name: 'Back to list', exact: true })).toHaveAttribute('href', '/navigation-fixture')
  await page.goto('/navigation-fixture/record?identity=tenant-a%3Auser-a')
  await expect(page.getByRole('link', { name: 'Back to list', exact: true })).toHaveAttribute('href', /pageIndex%22%3A6/)
  await page.addInitScript(() => { Object.defineProperty(window, 'sessionStorage', { get() { throw Error('blocked') } }) })
  await page.goto('/navigation-fixture')
  await page.getByRole('button', { name: 'Page 5', exact: true }).click()
  await page.getByRole('link', { name: 'Open record', exact: true }).click()
  await page.getByRole('link', { name: 'Back to list', exact: true }).click()
  await expect(page.getByLabel('current page')).toHaveText('5')
})

test("bounds change only after successful loading; errors keep the requested page", async ({ page }) => {
  await page.goto('/navigation-fixture')
  await page.getByRole('button', { name: 'Page 5', exact: true }).click()
  await page.getByRole('button', { name: 'Fail request', exact: true }).click()
  // Wait for the simulated failed response before starting another request.
  // Otherwise its timer can resolve during the following successful response.
  await expect(page.getByRole('navigation', { name: 'Pagination', exact: true })).toHaveCount(0)
  await expect(page.getByLabel('current page')).toHaveText('5')
  await page.getByRole('button', { name: 'Load fewer records', exact: true }).click()
  await expect(page.getByLabel('current page')).toHaveText('3')
  await page.getByRole('button', { name: 'Load empty records', exact: true }).click()
  await expect(page.getByLabel('current page')).toHaveText('1')
})

test("the real enquiry list requests a restored page and preserves its filters", async ({ page }) => {
  const requests: URL[] = []
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url()); requests.push(url)
    if (url.pathname === '/api/modules') return route.fulfill({ json: { modules: [{ key: 'crm', allowed: true, enabled: true }], permissions: null } })
    if (url.pathname === '/api/settings/display') return route.fulfill({ json: { settings: { timeZone: 'Asia/Kolkata' } } })
    if (url.pathname === '/api/crm/enquiries/lead-81') return route.fulfill({ json: { id: 'lead-81', title: 'Restored enquiry', status: 'NEW', version: 1, canManage: true, canEdit: true, contactId: 'contact', contact: { id: 'contact', name: 'Pilot contact' }, assignedUserId: 'admin', assignee: { id: 'admin', name: 'Test Admin' }, customFields: [], realEstateEnabled: false } })
    if (url.pathname.includes('custom-fields/form')) return route.fulfill({ json: [] })
    if (url.pathname === '/api/crm/enquiries') return route.fulfill({ json: { items: [{ id: 'lead-81', title: 'Restored enquiry', status: 'NEW', contact: { name: 'Pilot contact' } }], page: Number(url.searchParams.get('page')), pageSize: 20, total: 150, totalPages: 8 } })
    return route.fulfill({ json: { items: [], total: 0, page: 1, pageSize: 20, totalPages: 1 } })
  })
  const params = new URLSearchParams({ 'l.crm-enquiries-all.pagination': JSON.stringify({ pageIndex: 4, pageSize: 20 }), 'l.crm-enquiries-all.search': JSON.stringify('pilot'), 'l.crm-enquiries-all.filter': JSON.stringify('NEW') })
  await page.goto('/crm/enquiries?' + params)
  await expect(page.getByRole('link', { name: 'Restored enquiry', exact: true })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Pagination', exact: true })).toContainText('Page 5 of 8')
  expect(requests.some(url => url.pathname === '/api/crm/enquiries' && url.searchParams.get('page') === '5' && url.searchParams.get('q') === 'pilot' && url.searchParams.get('status') === 'NEW')).toBe(true)
  await page.reload()
  await expect(page.getByRole('navigation', { name: 'Pagination', exact: true })).toContainText('Page 5 of 8')
  await page.getByRole('link', { name: 'Restored enquiry', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Restored enquiry', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Back to enquiries', exact: true }).click()
  await expect(page.getByRole('navigation', { name: 'Pagination', exact: true })).toContainText('Page 5 of 8')
  expect(requests.filter(url => url.pathname === '/api/crm/enquiries').every(url => url.searchParams.get('page') === '5')).toBe(true)
})

test("service, inventory, leave and shift lists keep restored pagination on mount", async ({ page }) => {
  const reads: URL[] = []
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url()); reads.push(url)
    if (url.pathname === '/api/modules') return route.fulfill({ json: { modules: ['services', 'inventory', 'leaves', 'shifts'].map(key => ({ key, allowed: true, enabled: true })), permissions: null } })
    if (url.pathname.startsWith('/api/settings')) return route.fulfill({ json: { settings: { timeZone: 'Asia/Kolkata', currency: 'INR', locale: 'en-IN', dateFormat: 'dd/MM/yyyy', firstDayOfWeek: 'MONDAY', workingHours: [] } } })
    return route.fulfill({ json: { items: [], total: 150, totalPages: 15, page: Number(url.searchParams.get('page') || '1'), pageSize: 10 } })
  })
  for (const [path, scope, endpoint] of [['/services/categories', 'service-categories', '/api/service-categories'], ['/inventory/categories', 'inventory-categories', '/api/inventory/categories'], ['/leaves', 'leaves', '/api/leaves/definitions'], ['/shifts', 'shifts', '/api/shifts/templates']]) {
    reads.length = 0
    const params = new URLSearchParams({ [`l.${scope}.pagination`]: JSON.stringify({ pageIndex: 4, pageSize: 10 }) })
    await page.goto(path + '?' + params)
    await expect(page.getByRole('navigation', { name: 'Pagination', exact: true })).toContainText('Page 5 of 15')
    expect(reads.filter(url => url.pathname === endpoint).some(url => url.searchParams.get('page') === '5')).toBe(true)
    expect(reads.filter(url => url.pathname === endpoint).every(url => url.searchParams.get('page') === '5')).toBe(true)
  }
  await page.screenshot({ path: test.info().outputPath('restored-shift-list.png'), fullPage: true, animations: 'disabled' })
})
