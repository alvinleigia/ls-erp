import { withReceivablesApi } from "@/application/receivables/http"
import { readJson } from "@/platform/business-api"

export const GET = (request: Request) => withReceivablesApi(request, service => service.periods())
export const POST = (request: Request) => withReceivablesApi(request, async service => service.closePeriod(await readJson(request)))
