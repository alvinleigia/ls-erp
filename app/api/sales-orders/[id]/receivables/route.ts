import { z } from "zod"
import { withReceivablesApi } from "@/application/receivables/http"
import { readJson } from "@/platform/business-api"
type Context = { params: Promise<{ id: string }> }
export const GET = (request: Request, context: Context) => withReceivablesApi(request, async service => {
  const params = new URL(request.url).searchParams
  const page = z.coerce.number().int().min(1).max(100000).parse(params.get("page") || 1)
  const payments = z.enum(["active", "all"]).parse(params.get("payments") ?? "all")
  return service.get((await context.params).id, page, payments)
})
export const POST = (request: Request, context: Context) => withReceivablesApi(request, async service => service.open((await context.params).id, await readJson(request)))
