import { withSalesOrdersApi } from "@/application/sales-orders/http"
import { readJson } from "@/platform/business-api"

type Context = { params: Promise<{ id: string }> }
export const GET = (request: Request, context: Context) =>
  withSalesOrdersApi(request, async service => service.reviewDate((await context.params).id))
export const POST = (request: Request, context: Context) =>
  withSalesOrdersApi(request, async service => service.correctDate((await context.params).id, await readJson(request)))
