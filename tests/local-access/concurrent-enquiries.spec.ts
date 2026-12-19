import { test, expect, type Browser } from "@playwright/test"
import { seed, login, json } from "./fixtures"

async function setup(browser: Browser) {
  const fixture = await seed()
  const { context } = await login(browser, fixture.origin, fixture.users.admin.email)
  try {
    const team = await json(context, "/api/teams", 201, "POST", { name: "Inside sales" })
    const assignedUserId = fixture.users.staff.id
    await json(context, `/api/teams/${team.id}/members`, 200, "POST", { userId: assignedUserId, version: team.version })
    const contact = await json(context, "/api/crm/contacts", 201, "POST", { name: "Team buyer" })
    const office = await json(context, "/api/workspace/office")
    const headers = { "x-office-id": office.creationOffice.id, "x-office-version": String(office.version) }
    const data = { contactId: contact.id, assignedUserId, salesTeamId: team.id }
    return { fixture, context, headers, data }
  } catch (error) {
    await context.close()
    await fixture.db.end()
    throw error
  }
}

test("overlapping team enquiries across tenants save once with the correct assignment and history", async ({ browser }) => {
  test.setTimeout(240_000)
  const tenants: Awaited<ReturnType<typeof setup>>[] = []
  const titles = Array.from({ length: 16 }, (_, i) => `Parallel enquiry ${i + 1}`)
  try {
    for (let i = 0; i < 4; i++) tenants.push(await setup(browser))
    // One stream per tenant, with no client retries. Independent writers must
    // not need to resubmit successful requests or reconcile duplicate events.
    const responses = await Promise.all(tenants.map(async ({ context, headers, data }) => {
      const statuses = []
      for (const title of titles) {
        const response = await context.request.post("/api/crm/enquiries", { headers, data: { ...data, title } })
        statuses.push(response.status())
      }
      return statuses
    }))
    expect(responses.flat().filter(status => status !== 201)).toEqual([])
    for (const { fixture, data } of tenants) {
      const { rows } = await fixture.db.query(`
        SELECT e.id, e.title, e."assignedUserId", e."contactId", e."salesTeamId",
          array_agg(a.event::text ORDER BY a.event::text) AS events
        FROM "CrmEnquiry" e LEFT JOIN "CrmActivity" a ON e.id = a."enquiryId" AND e."tenantId" = a."tenantId"
        WHERE e."tenantId" = $1 AND e.title LIKE 'Parallel enquiry %' GROUP BY e.id`, [fixture.slug])
      expect(rows.map(row => row.title).sort()).toEqual([...titles].sort())
      for (const row of rows) expect(row).toMatchObject({ ...data, events: ["assigned", "created"] })
    }
  } finally {
    for (const { fixture, context } of tenants) {
      await context.close()
      await fixture.db.end()
    }
  }
})
