import { redirect } from "next/navigation"
import { datasetHref } from "@/platform/reporting/record-dataset"
import { dashboardRecordSchema } from "@/application/dashboard/validation"
import { attributionQuery } from "@/platform/collaborators/report-validation"

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const result = dashboardRecordSchema.safeParse(await searchParams)
  if (!result.success || !result.data.startDate || !result.data.endDate) redirect("/dashboard")
  const q = result.data
  redirect(datasetHref({ ...attributionQuery(q), kind: q.kind, from: q.startDate!, through: q.endDate! }))
}
