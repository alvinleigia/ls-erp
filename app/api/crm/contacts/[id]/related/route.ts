import { prisma } from "@/lib/prisma"
import { withBusinessApi } from "@/platform/business-api"
import { createContactRelatedService } from "@/application/crm/contact-related"

export const GET = (request: Request, context: { params: Promise<{ id: string }> }) =>
  withBusinessApi(request, async actor => createContactRelatedService(prisma, actor).list((await context.params).id, Object.fromEntries(new URL(request.url).searchParams)))
