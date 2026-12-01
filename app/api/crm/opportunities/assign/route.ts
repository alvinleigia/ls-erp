import { withCrmApi } from "@/application/crm/http"
import { readJson } from "@/platform/business-api"
export const POST = (request: Request) => withCrmApi(request, async service => service.assignOpportunities(await readJson(request)))
