# Daily call report (P13S)

Open **Activities → Daily call report**. The dashboard's CRM section, Sales
reports and Activity overview also link to it. It defaults to **My calls** and
today in the tenant's business time zone. Choose a date or use **Today** and
**Refresh**; there is no background polling or separate counter to maintain.

| Counter | Meaning |
| --- | --- |
| Total calls | Completed/logged CALL activities; one count per attempt |
| Answered | Connected + Not interested |
| No answer | Only the No answer outcome |
| Other outcomes | Busy, voicemail, wrong number and unclassified outcomes |
| Unique contacts | Distinct saved contact IDs in the selected calls |
| Calls with next follow-up | Calls with a readable, non-cancelled saved next activity |

The outcome table shows each outcome separately. Answered + No answer + Other
outcomes equals Total calls. Repeated attempts count separately in Total calls
and once per contact in Unique contacts. All configured activity types whose
base type is CALL count. Open/cancelled activities and scheduled future retries
do not become call attempts until completed/logged.

Dates and assignment credit follow existing CRM reporting: `completedAt` in the
business time zone, credited to `assignedUserId`. The person who clicks Complete
and the optional backdated occurrence note do not change that attribution. This
is reporting of saved CRM activity, not phone-system dial tracking.

Manual and rule-created next steps use the existing `followUpOfId` relationship.
They do not inflate attempts. The follow-up counter reflects current readable
next-step state; it is not a frozen historical EOD snapshot. Completed next steps
still count as a saved next step; cancelled ones do not.

## Access and filters

- Requires CRM activation plus Activities Read and Reports Read. Personal reporting
  does not require enquiry/opportunity Read or grant new actions.
- Report Own limits reject team scope and other staff IDs. Broader report limits
  allow **All accessible calls**, still intersected with native activity Read,
  office/RLS and Restricted sharing.
- Team and assigned-staff selectors reuse current directory permission gates.
  Team selection uses the linked enquiry/opportunity's team, not every team the
  caller belongs to. Contact-only calls remain in the unfiltered/personal total.
- All/inbound/outbound direction filtering uses the saved call direction.
- Call-count links open the normal Activities list with date, scope, owner/team,
  direction and outcome conditions. Its search, filters, pagination and export
  remain available. Distinct-contact and next-step counts are informational;
  they are not links to a misleading call-row count.

## Implementation and verification

`call-outcomes.ts` supplies the shared completion outcome registry, answered
classification and native outcome filters. `call-report.ts` uses the canonical
scoped CRM completed-call set and a single SQL aggregate; it does not load all
activity IDs into the application. Current permissions/module/office checks are
repeated on every request. No migration, tenant-data rewrite or permission grant
is required.

After `npm.cmd run build`, `npm.cmd run test:call-report` runs against disposable
local PostgreSQL and synthetic tenants. It covers actual manual/rule completion,
outcome/list reconciliation, repeated contacts, midnight boundaries, contact-only
calls, directions, team selection, cancelled next steps, Restricted records,
office removal, permission/module revocation and desktop/mobile UI. Existing
activity and dashboard regressions are included. Hosted tenant data is untouched.

Local verification on 2026-12-02 passed 52 targeted server/navigation checks and
six real-browser flows (two call-report flows and four dashboard regressions).
TypeScript, targeted lint and the optimized build passed. Staff desktop/mobile
screenshots were inspected; test data used only a disposable local database.
