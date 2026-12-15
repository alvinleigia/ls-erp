import { DATE_FORMAT_OPTIONS } from "@/types/scheduling"

export function inputDateFormat(format?: string) {
  return DATE_FORMAT_OPTIONS.find(option => option.value === format)?.value ?? "yyyy-MM-dd"
}

// Calendar days never pass through the device's time zone.
export function displayInputDate(iso: string, format: string) {
  if (!iso) return ""
  const [year, month, day] = iso.split("-")
  return format.replace("yyyy", year).replace("MM", month).replace("dd", day)
}

// Also accept a complete ISO date pasted from a spreadsheet or API.
export function parseInputDate(text: string, format: string): string | null {
  if (!text) return ""
  const pattern = /^\d{4}-\d{2}-\d{2}$/.test(text) ? "yyyy-MM-dd" : format
  const part = (token: string) => text.slice(pattern.indexOf(token), pattern.indexOf(token) + token.length)
  const iso = [part("yyyy"), part("MM"), part("dd")].join("-")
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || iso.startsWith("0000") || displayInputDate(iso, pattern) !== text) return null
  const date = new Date(iso + "T00:00:00Z")
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(iso) ? iso : null
}
