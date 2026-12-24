import { CrmError } from "./policy"

export const CRM_EXPORT_LIMIT = 2000
export function checkExportLimit(total: number) {
  if (total > CRM_EXPORT_LIMIT) throw new CrmError(400, `This export exceeds ${CRM_EXPORT_LIMIT.toLocaleString("en-US")} rows. Narrow the filters and try again.`)
}

export { spreadsheetCsv as crmCsv } from "@/platform/imports/csv"

// Keep the business date first for spreadsheet grouping. The offset preserves
// the instant even when daylight saving repeats a local hour. Never use for DATEs.
export function csvTimestampFormatter(timeZone: string) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", hourCycle: "h23",
    hour: "2-digit", minute: "2-digit", second: "2-digit", fractionalSecondDigits: 3, timeZoneName: "longOffset",
  })
  return (value: Date | string | null | undefined) => {
    if (value == null) return ""
    const parts = Object.fromEntries(formatter.formatToParts(new Date(value)).map(({ type, value }) => [type, value]))
    const offset = parts.timeZoneName.replace(/^GMT/, "").replace(/^\+00:00$/, "Z") || "Z"
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}.${parts.fractionalSecond}${offset}`
  }
}
