import { categoryBlock, categorySection, sampleCategoryBlock } from "./category-block"
import { categoryBalances } from "./categories"
import { Prisma } from '@prisma/client'
import type { BusinessActor } from '@/platform/policy'
import { BusinessError } from '@/platform/policy'
import type { DocumentBlock, DocumentPayload, DocumentProvider } from '@/platform/documents/contracts'
import { resolveDocumentLayout, starterDocumentLayout, type DocumentLayout, type TemplateCatalog, type TemplateField } from '@/platform/documents/layout'
import { defaultDocumentAppearance } from '@/platform/documents/appearance'
import type { DocumentContent } from '@/platform/documents/validation'
import { participantDocumentBlocks, participantAddressBlocks, participantAddressSections } from '@/platform/participants/document-blocks'
import type { OrderDocumentContext } from '@/modules/sales-orders/documents'
import { formatDecimalCurrency } from '@/lib/formatting'
import { formatDateForDisplay } from '@/lib/date'
import type { ReceivableDocumentEvidence } from './document-evidence'
import { authorizeReceivableDocumentSource } from './document-evidence'

type FinancialReader = (tx: Prisma.TransactionClient, actor: BusinessActor, id: string) => Promise<ReceivableDocumentEvidence>
type Details = { rows: { label: string; value: string }[]; values: Record<string, string> }
type DetailsAddon = { fields: TemplateField[]; sample: () => Details; read: (context: OrderDocumentContext) => Details }
const section = (key: string, attrs = {}): Extract<DocumentLayout['content'][number], { type: 'documentSection' }> => ({ type: 'documentSection', attrs: { key, ...attrs } })
const field = (key: string): Extract<DocumentLayout['content'][number], { type: 'paragraph' }> => ({ type: 'paragraph', content: [{ type: 'documentField', attrs: { key } }] })
const starter: DocumentLayout = { type: 'doc', content: [
  { type: 'heading', attrs: { level: 1, textAlign: 'right' }, content: [{ type: 'documentField', attrs: { key: 'document.title', documentTitle: true } }] },
  { type: 'documentColumns', attrs: { panel: true }, content: [
    { type: 'documentColumn', content: [section('participants', { compact: true, hideTitle: true })] },
    { type: 'documentColumn', content: [section('references', { compact: true, hideTitle: true, labelValue: true, alignEnd: 1 })] },
  ] },
  field('template.opening'),
  section('amount-due', { highlightSummary: true }),
  section('due-items', { boldHeader: true }),
  { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'Payment information' }] },
  { type: 'paragraph', content: [{ type: 'documentField', attrs: { key: 'demand.notice' }, marks: [{ type: 'fontSize', attrs: { size: 9 } }] }] },
  section('balance-summary', { tableColumns: 2, boldHeader: true }),
  { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'Terms and conditions' }] },
  { type: 'paragraph', content: [{ type: 'documentField', attrs: { key: 'template.terms' }, marks: [{ type: 'fontSize', attrs: { size: 9 } }] }] },
  { type: 'documentColumns', content: [
    { type: 'documentColumn', content: [section('bank-details', { boldHeader: true })] },
    { type: 'documentColumn', content: [section('issuer-signature')] },
  ] },
] }
export const demandTemplateCatalog: TemplateCatalog = {
  fields: [
    { key: 'document.title', label: 'Document title' }, { key: 'document.reference', label: 'Demand reference' }, { key: 'document.date', label: 'Demand date' },
    { key: 'company.name', label: 'Issuing company' }, { key: 'company.address', label: 'Company address' }, { key: 'company.contact', label: 'Company contact' },
    { key: 'customer.name', label: 'Customer name' }, { key: 'order.reference', label: 'Order / booking reference' },
    { key: 'demand.amount', label: 'Unpaid scheduled dues as of demand date' },
    { key: 'demand.notice', label: 'Payment information and balance notices' },
    { key: 'balance.total', label: 'Total confirmed receivables' }, { key: 'balance.received', label: 'Payments received as of demand' },
    { key: 'balance.outstanding', label: 'Total outstanding including future dues' }, { key: 'balance.future', label: 'Future scheduled outstanding' },
    { key: 'balance.undated', label: 'Outstanding without a due date' },
    { key: 'template.opening', label: 'Opening wording' }, { key: 'template.terms', label: 'Approved terms' },
  ],
  sections: [
    { key: 'participants', label: 'Customers and correspondence', required: true }, ...participantAddressSections,
    { key: 'references', label: 'Booking / order details', required: true },
    { key: 'amount-due', label: 'Amount requested', required: true },
    { key: 'due-items', label: 'Unpaid due instalments and charges', required: true },
    categorySection,
    { key: 'balance-summary', label: 'Balance as of demand', required: true },
    { key: 'demand-notice', label: 'Balance and pending-charge notices', required: true, alternativeFields: ['demand.notice'] },
    { key: 'bank-details', label: 'Payment bank details', required: true },
  ], starter,
}
export const paymentDemandDefaults: DocumentContent = {
  title: 'PAYMENT DEMAND', opening: 'Please arrange payment of the unpaid scheduled instalments and charges listed below. Quote your booking / order reference when making payment.',
  terms: 'If you have already paid, please share the transaction reference with our accounts team for reconciliation.',
  address: '', contact: '', signatory: 'Authorised signatory', useTenantLogo: true, useCompanyDetails: true, useCompanyFooter: false, enabled: false,
  layout: starter,
  appearance: { ...defaultDocumentAppearance, titleSize: 16, spacing: 'compact', margins: 'narrow', colour: 'charcoal-orange', headingRules: false, draftBanner: true, issuerLayout: 'stacked', boldSignatory: true, signatoryBlankLines: 4, tableStyle: 'banded', tablePadding: 4, headerLayout: 'beside-logo', referenceLayout: 'header', logoSize: 'small', companyHeading: false, repeatHeading: true, lineHeight: 1.1, spaceAfter: 4, headingSpacing: 8 },
}
// Use decimal amounts and the business-local date. Future/undated balances are
// disclosed, never silently called due. The reader authorizes both financial resources.
export function demandPosition(financial: ReceivableDocumentEvidence, date: string) {
  if (financial.state !== 'OPENED') throw new BusinessError(409, 'Open and review receivables and their due dates before preparing a payment demand.')
  const zero = () => new Prisma.Decimal(0), due = financial.lines.filter(row => row.dueOn !== null && row.dueOn <= date && new Prisma.Decimal(row.outstanding).gt(0))
  const sum = (rows: typeof financial.lines) => rows.reduce((value, row) => value.plus(row.outstanding), zero()).toString()
  return { due, amount: sum(due), future: sum(financial.lines.filter(row => row.dueOn !== null && row.dueOn > date)), undated: sum(financial.lines.filter(row => row.dueOn === null)) }
}
export function demandBlocks(context: OrderDocumentContext, financial: ReceivableDocumentEvidence, details: Details = { rows: [], values: {} }) {
  const position = demandPosition(financial, context.date)
  if (financial.state !== 'OPENED') throw new BusinessError(409, 'Open receivables first.')
  if (new Prisma.Decimal(position.amount).lte(0)) throw new BusinessError(409, 'There are no unpaid instalments or charges due as of today. Review the receivable due dates before requesting payment.')
  const money = (value: string) => formatDecimalCurrency(value, context.order.currency, context.snapshot), date = (value: string) => formatDateForDisplay(value, context.snapshot.dateFormat)
  const notice = ['Only unpaid scheduled dues dated on or before this demand are requested. Future and undated amounts are excluded. Agreed milestone conditions continue to apply.', 'Balances reflect posted payments at preparation. Later payments or reversals do not change this historical copy. This is not a receipt or tax invoice.', ...((context.snapshot.calculation.hasPending || financial.provisionalExtras) ? ['Any charges still unconfirmed are excluded. Separately confirmed extras are included in receivables.'] : [])]
  const values = { ...details.values, 'demand.amount': money(position.amount), 'demand.notice': notice.join('\n\n'), 'balance.total': money(financial.total), 'balance.received': money(financial.paid), 'balance.outstanding': money(financial.outstanding), 'balance.future': money(position.future), 'balance.undated': money(position.undated) }
  const blocks: DocumentBlock[] = [
    ...participantDocumentBlocks(context.snapshot.participants).map(row => ({ ...row, key: 'participants' })), ...participantAddressBlocks(context.snapshot.participants),
    { key: 'references', title: 'Booking / order details', table: { headings: ['Detail', 'Value'], widths: [1, 2], rows: [['Order / booking', context.order.reference!], ['Demand date', date(context.date)], ...context.snapshot.context.map(row => [row.label, row.value]), ...details.rows.map(row => [row.label, row.value])] } },
    { key: 'amount-due', title: '', summary: { label: 'Amount requested as of ' + date(context.date), value: values['demand.amount'], paragraphIndex: 0 }, paragraphs: ['Amount requested as of ' + date(context.date) + ': ' + values['demand.amount']] },
    { key: 'due-items', title: 'Payment requested', table: { headings: ['Instalment / charge', 'Due date', 'Scheduled', 'Received', 'Amount due'], widths: [2.4, 1, 1.3, 1.3, 1.4], rows: position.due.map(row => [row.label, date(row.dueOn!), money(row.amount), money(row.paid), money(row.outstanding)]) } },
    { key: 'balance-summary', title: 'Balance summary - as of demand', table: { headings: ['Summary', 'Amount'], widths: [2, 1], rows: [['Total confirmed receivables', values['balance.total']], ['Payments received', values['balance.received']], ['Total outstanding', values['balance.outstanding']], ['Due now (requested above)', values['demand.amount']], ['Future scheduled outstanding', values['balance.future']], ['Outstanding without a due date', values['balance.undated']]] } },
    categoryBlock(categoryBalances(financial.lines), money),
    { key: 'demand-notice', title: 'Payment information', paragraphs: notice },
    ...(!Object.values(context.snapshot.content.bank).some(Boolean) ? [{ key: 'bank-details', title: 'Payment instructions', paragraphs: ['Contact the issuing company for payment instructions; no bank account is recorded on the accepted order.'] }] : []),
  ]
  return { blocks, values, position }
}
function sample(content: DocumentContent, catalog: TemplateCatalog, company: { id: string; name: string }, details?: Details): DocumentPayload {
  const date = '2026-12-03', money = (value: string) => 'INR ' + Number(value).toLocaleString('en-IN', { minimumFractionDigits: 2 }), amount = '310000'
  const notice = ['Future and undated amounts are excluded from this request. Agreed milestone conditions continue to apply.', 'Balances reflect posted payments at preparation. This is a payment request, not a receipt or tax invoice.']
  const values = { ...details?.values, 'document.title': content.title, 'document.reference': 'SAMPLE-ORDER/PD/001', 'document.date': '03/12/2026', 'company.name': company.name, 'company.address': content.address, 'company.contact': content.contact, 'customer.name': 'Sample Customer', 'order.reference': 'SAMPLE-ORDER', 'demand.amount': money(amount), 'demand.notice': notice.join('\n\n'), 'balance.total': money('5100000'), 'balance.received': money('200000'), 'balance.outstanding': money('4900000'), 'balance.future': money('4590000'), 'balance.undated': money('0'), 'template.opening': content.opening, 'template.terms': content.terms }
  const blocks: DocumentBlock[] = [
    { key: 'participants', title: 'Sample Customer', paragraphs: ['Example customer only', 'Example City, Goa, India', 'customer@example.test'] },
    { key: 'references', title: 'Booking / order details', table: { headings: ['Detail', 'Value'], widths: [1, 2], rows: [['Order / booking', 'SAMPLE-ORDER'], ['Demand date', values['document.date']], ...(details?.rows ?? []).map(row => [row.label, row.value])] } },
    { key: 'amount-due', title: '', summary: { label: 'Amount requested as of ' + values['document.date'], value: values['demand.amount'], paragraphIndex: 0 }, paragraphs: ['Amount requested as of ' + values['document.date'] + ': ' + values['demand.amount']] },
    { key: 'due-items', title: 'Payment requested', table: { headings: ['Instalment / charge', 'Due date', 'Scheduled', 'Received', 'Amount due'], widths: [2.4, 1, 1.3, 1.3, 1.4], rows: [['Booking instalment', '01/12/2026', money('510000'), money('200000'), money(amount)]] } },
    { key: 'balance-summary', title: 'Balance summary - as of demand', table: { headings: ['Summary', 'Amount'], widths: [2, 1], rows: [['Total confirmed receivables', values['balance.total']], ['Payments received', values['balance.received']], ['Total outstanding', values['balance.outstanding']], ['Due now (requested above)', values['demand.amount']], ['Future scheduled outstanding', values['balance.future']], ['Outstanding without a due date', values['balance.undated']]] } },
    { key: 'demand-notice', title: 'Payment information', paragraphs: notice },
    sampleCategoryBlock("200000", money),
    { key: 'bank-details', title: 'Payment bank details', table: { headings: ['Detail', 'Value'], widths: [1, 2], rows: [['Account name', 'Example Company - TEST ONLY'], ['Account number', '000000000000'], ['Bank', 'Example Bank'], ['IFSC / routing code', 'SAMPLE00000']] } },
  ]
  return { format: 1, title: content.title, reference: values['document.reference'], date, sourceReference: values['order.reference'], company, issuer: { address: content.address, contact: content.contact, signatory: content.signatory }, opening: content.opening, terms: content.terms, appearance: content.appearance, branding: null, blocks, body: resolveDocumentLayout(content.layout ?? starterDocumentLayout(catalog), catalog, values, blocks) }
}
export function createPaymentDemandProvider(readFinancial: FinancialReader, addon?: DetailsAddon): DocumentProvider<OrderDocumentContext> {
  return {
    key: 'payment-demand', name: 'Payment demand', code: 'PD', modules: ['salesOrders', 'receivables'], requirements: ['salesOrders.read', 'receivables.read', 'orderPayments.read'],
    defaults: paymentDemandDefaults, templateCatalog: { ...demandTemplateCatalog, fields: [...demandTemplateCatalog.fields, ...(addon?.fields ?? [])] },
    sample: (content, catalog, company) => sample(content, catalog, company, addon?.sample()),
    async historicalThroughVersion(tx,actor,context) {
      const revision=await tx.orderScheduleRevision.findFirst({
        where:{tenantId:actor.tenantId,orderId:context.order.id,kind:"APPROVE"},
        orderBy:{accountVersion:"desc"},select:{details:true},
      })
      return Number((revision?.details as Prisma.JsonObject | undefined)?.demandVersion ?? 0)
    },
    async authorizeDownload(tx, actor, context) { await authorizeReceivableDocumentSource(tx, actor, context.order.id) },
    async blocks(tx, actor, context) {
      const financial = await readFinancial(tx, actor, context.order.id), result = demandBlocks(context, financial, addon?.read(context))
      return { blocks: result.blocks, values: result.values, evidence: { financial, demandDate: context.date, amountRequested: result.position.amount } as Prisma.InputJsonValue }
    },
  }
}
