import { withDocumentTemplatesApi } from "@/application/order-documents/http"
export const GET=(request:Request)=>withDocumentTemplatesApi(request,service=>service.scopeCatalog(Object.fromEntries(new URL(request.url).searchParams)))
