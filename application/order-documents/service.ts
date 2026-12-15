import { realEstateQuotationTemplateScope } from "@/modules/real-estate/quotation-template"
import type { PrismaClient } from "@prisma/client"
import { createOrderDocumentService } from "@/modules/sales-orders/documents"
import { orderAcknowledgement } from "@/modules/sales-orders/document-provider"
import { realEstateOrderDocuments } from "@/modules/real-estate/order-documents"
import { readReceivableDocumentEvidence } from "@/modules/receivables/document-evidence"
import { createPaymentDemandProvider } from "@/modules/receivables/demand-template"
import { realEstateReceiptDetails } from "@/modules/real-estate/receipt-details"
import { createDocumentTemplateService } from "@/platform/documents/template-service"
import { applicationPaymentReceiptProvider } from "@/application/payment-documents/service"
import { invoiceDocumentProviders } from "@/modules/customer-invoices/document-provider"
import { statutoryTemplateTypes } from "@/platform/tax/localizations/india-statutory-pdf"
import { quotationCompanyTemplate } from "@/modules/sales-documents/company-template"
import { uploadOrderDocumentPdf,removeUnusedPdf,archivedPdfUrl,readArchivedDocumentPdf } from "@/platform/storage/documents"
import type { DocumentIdentity,DocumentStorage } from "@/platform/documents/contracts"
export const orderDocumentProviders=[orderAcknowledgement,...realEstateOrderDocuments(readReceivableDocumentEvidence),createPaymentDemandProvider((tx,actor,id)=>readReceivableDocumentEvidence(tx,actor,id,true),realEstateReceiptDetails)]
const storage:DocumentStorage={upload:uploadOrderDocumentPdf,remove:removeUnusedPdf,url:archivedPdfUrl,read:readArchivedDocumentPdf}
export const applicationOrderDocuments=(db:PrismaClient,identity:DocumentIdentity,options?:{storage?:DocumentStorage;render?:Parameters<typeof createOrderDocumentService>[4]})=>createOrderDocumentService(db,identity,orderDocumentProviders,options?.storage??storage,options?.render)
export const applicationDocumentTemplates=(db:PrismaClient,identity:DocumentIdentity)=>createDocumentTemplateService(db,identity,[...orderDocumentProviders,applicationPaymentReceiptProvider,...invoiceDocumentProviders,...statutoryTemplateTypes,quotationCompanyTemplate],[realEstateQuotationTemplateScope])
