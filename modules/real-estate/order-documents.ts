import type { Prisma } from "@prisma/client"
import { BusinessError, type BusinessActor } from "@/platform/policy"
import type { DocumentProvider, DocumentBlock } from "@/platform/documents/contracts"
import { documentHash } from "@/platform/documents/hash"
import type { OrderDocumentContext } from "@/modules/sales-orders/documents"
import { orderDocumentBlocks } from "@/modules/sales-orders/document-provider"
import type { ReceivableDocumentEvidence } from "@/modules/receivables/document-evidence"
import { propertyDocumentEvidenceSchema, readPropertyDocumentEvidenceSet } from "./document-evidence"
import { projectScope } from "./service"
import { reservationClock } from "@/modules/catalog/reservation-availability"
import { formatDecimalCurrency } from "@/lib/formatting"
import { salesOrderRecordScope } from "@/platform/access/record-scope"
import { recordLimits } from "@/platform/access/rules"
import { orderTemplateCatalog } from "@/modules/sales-orders/document-template"
import { sampleDocument } from "@/modules/sales-orders/document-template-sample"
import type { TemplateCatalog } from "@/platform/documents/layout"
import type { DocumentContent } from "@/platform/documents/validation"
import { defaultDocumentAppearance, type DocumentAppearance } from "@/platform/documents/appearance"
import { propertyDocumentFields, propertyUnitsSection, propertyDocumentValues } from "./document-fields"
const roles={CUSTOMER:"Primary applicant",ADDITIONAL_CUSTOMER:"Co-applicant",REPRESENTATIVE:"Representative"}

// A booking intimation identifies the accepted customers and reserved property.
// Commercial schedules remain available to include, without forcing them into a welcome letter.
const bookingAppearance: DocumentAppearance = {
  ...defaultDocumentAppearance, colour: "charcoal-orange",
  spacing: "compact", lineHeight: 1.25, spaceAfter: 4, headingSpacing: 8, headingRules: false,
  headerLayout: "beside-logo", referenceLayout: "header", logoSize: "small", companyHeading: false,
  draftBanner: true, repeatHeading: true, tableStyle: "banded", tablePadding: 6,
  boldSignatory: true, signatoryBlankLines: 3,
}
const bookingTemplateCatalog:TemplateCatalog={...orderTemplateCatalog,fields:[...orderTemplateCatalog.fields,...propertyDocumentFields],sections:[...orderTemplateCatalog.sections.map(section=>({...section,required:section.key==="participants"})),propertyUnitsSection],starter:{type:"doc",content:[
  {type:"heading",attrs:{level:1,textAlign:"right"},content:[{type:"documentField",attrs:{key:"document.title",documentTitle:true}}]},
  {type:"documentColumns",attrs:{panel:true,fitPanels:true},content:[
    {type:"documentColumn",content:[
      {type:"paragraph",content:[{type:"text",text:"To,"}]},
      {type:"documentSection",attrs:{key:"participants",compact:true}},
    ]},
    {type:"documentColumn",content:[
      {type:"paragraph",attrs:{textAlign:"right"},content:[{type:"text",text:"Booking / order reference: ",marks:[{type:"bold"}]},{type:"documentField",attrs:{key:"order.reference"}}]},
      {type:"paragraph",attrs:{textAlign:"right"},content:[{type:"text",text:"Booking date: ",marks:[{type:"bold"}]},{type:"documentField",attrs:{key:"order.booking-date"}}]},
    ]},
  ]},
  {type:"paragraph"},
  {type:"paragraph",content:[{type:"text",text:"Dear Sir/Madam,",marks:[{type:"bold"}]}]},
  {type:"paragraph",content:[{type:"documentField",attrs:{key:"template.opening"}}]},
  {type:"documentSection",attrs:{key:"property-units",compact:false}},
  {type:"heading",attrs:{level:2},content:[{type:"text",text:"Commercial terms and payment schedule"}]},
  {type:"paragraph",content:[{type:"documentField",attrs:{key:"template.terms"}}]},
  {type:"paragraph",content:[{type:"text",text:"Yours faithfully,"}]},
]}}
type FinancialReader=(tx:Prisma.TransactionClient,actor:BusinessActor,id:string)=>Promise<ReceivableDocumentEvidence>
const unitTableColumns = { headings: ["Unit", "Project / phase", "Area", "Location"], widths: [1.2, 2, 1.2, 2] }
function samplePropertyDocument(content:DocumentContent,catalog:TemplateCatalog,company:{id:string;name:string}, booking = false) {
  const property = booking
    ? { key: "property-units", title: "Booked property units", table: { ...unitTableColumns, rows: [["SAMPLE-PLOT-106", "Example Gardens", "250 sq m", "Example City, Goa, India"]] } }
    : { key: "property-units", title: "Property details", table: { headings: ["Detail","Value"], widths: [1,2], rows: [["Project","Example Gardens"],["Unit","SAMPLE-PLOT-106"],["Area","250 sq m"],["Location","Example City, Goa, India"]] } }
  return sampleDocument(content,catalog,company,[property],propertyDocumentValues([{ref:{code:'SAMPLE-PLOT-106',name:'Example Plot 106'},property:{project:{name:'Example Gardens',location:'Example City, Goa, India',parent:null},area:'250',areaUnit:'SQ_M'}}]))
}
function savedUnits(context:OrderDocumentContext) {
  const refs=context.snapshot.items?.filter(row=>row.kind==="UNIT")??[]
  if(!refs.length)throw new BusinessError(404,"No saved property units are available for this document.")
  return refs.map(ref=>{
    const parsed=ref.documentEvidence?.key==="realEstate"?propertyDocumentEvidenceSchema.safeParse(ref.documentEvidence.value):null
    if(!parsed?.success||parsed.data.tenantId!==context.order.tenantId||parsed.data.itemId!==ref.itemId)throw new BusinessError(404,"This revision has no saved property document evidence. Refresh selected items in a new quotation and use a replacement order.")
    return {ref,property:parsed.data}
  })
}
async function authorizeProperties(tx:Prisma.TransactionClient,actor:BusinessActor,context:OrderDocumentContext) {
  if(recordLimits(actor,"catalogItems","read").includes("NONE")||!await tx.salesOrder.findFirst({where:{AND:[salesOrderRecordScope({...actor,operation:{resource:"unitReservations",action:"read"}},"unitReservations"),{id:context.order.id}]},select:{id:true}}))throw new BusinessError(404,"The property document source is not available.")
  const units=savedUnits(context),projectIds=[...new Set(units.flatMap(row=>[row.property.project.id,...(row.property.project.path?.map(node=>node.id) || (row.property.project.parent?[row.property.project.parent.id]:[]))]))]
  const [projects,items]=await Promise.all([
    tx.realEstateProject.findMany({where:{AND:[projectScope(actor,"read"),{id:{in:projectIds}}]},select:{id:true,version:true,archived:true,lineage:{where:{ancestor:{archived:true}},select:{ancestorId:true},take:1}}}),
    tx.catalogItem.findMany({where:{tenantId:actor.tenantId,id:{in:units.map(row=>row.ref.itemId)},extensionKey:"realEstate",propertyUnit:{project:projectScope(actor,"read")}},select:{id:true,version:true,code:true,name:true,archived:true}}),
  ])
  if(projects.length!==projectIds.length||items.length!==units.length)throw new BusinessError(404,"The property document source is not available.")
  return {units,projects,items}
}
// Counters are intentionally omitted from this comparison: a description or
// catalogue price edit must not invalidate an unchanged accepted property.
function printedProperty(value:ReturnType<typeof propertyDocumentEvidenceSchema.parse>,shape=value){const {unitNumber,companyCode,floor,...rest}=value,p=value.project;return {...rest,...(shape.unitNumber!==undefined?{unitNumber}:{}),...(shape.companyCode!==undefined?{companyCode}:{}),...(shape.floor!==undefined?{floor}:{}),project:{id:p.id,name:p.name,code:p.code,location:p.location,...(shape.project.path&&p.path?{path:p.path.map(({id,name,code,location})=>({id,name,code,location}))}:{}),parent:p.parent?{id:p.parent.id,name:p.parent.name,code:p.parent.code,location:p.parent.location}:null}}}
async function propertyBlocks(tx:Prisma.TransactionClient,actor:BusinessActor,context:OrderDocumentContext,allotment:boolean) {
  const source=await authorizeProperties(tx,actor,context)
  if(source.projects.some(row=>row.archived||row.lineage.length>0)||source.items.some(row=>row.archived))throw new BusinessError(409,"Restore the selected property records before issuing a new letter.")
  const current=await readPropertyDocumentEvidenceSet(tx,actor,source.units.map(row=>row.ref.itemId))
  for(const unit of source.units){const now=current.find(row=>row.itemId===unit.ref.itemId),item=source.items.find(row=>row.id===unit.ref.itemId)!;if(!now||documentHash(printedProperty(now,unit.property))!==documentHash(printedProperty(unit.property))||item.code!==unit.ref.code||item.name!==unit.ref.name)throw new BusinessError(409,"Property details changed. Refresh selected items in a new quotation and use a replacement order.")}
  const clock=await reservationClock(tx),allocations=await tx.unitReservation.findMany({where:{tenantId:actor.tenantId,orderId:context.order.id,itemId:{in:source.units.map(row=>row.ref.itemId)},...(allotment?{status:"ALLOCATED"}:{OR:[{status:"ALLOCATED"},{status:"HELD",expiresAt:{gt:clock}}]})},select:{id:true,itemId:true,status:true,version:true,expiresAt:true},orderBy:{itemId:"asc"}})
  if(allocations.length!==source.units.length)throw new BusinessError(409,allotment?"Allocate every saved property unit before issuing an allotment letter.":"Reserve or allocate every saved property unit before issuing a booking intimation letter. An expired hold cannot be used.")
  const blocks:DocumentBlock[]=[{key:"property-units",title:allotment?"Allocated property units":"Booked property units",table:{...unitTableColumns,rows:source.units.map(({ref,property:p})=>[[p.companyCode || (p.unitNumber ? null : ref.code),p.unitNumber?`${p.category} ${p.unitNumber}`:ref.name,p.floor?`Floor: ${p.floor}`:null].filter(Boolean).join("\n"),(p.project.path?.map(node=>node.name)||[p.project.parent?.name,p.project.name]).filter(Boolean).join(" / "),p.area?`${p.area} ${p.areaUnit==="SQ_M"?"sq m":"sq ft"}`:"Not supplied",p.project.location||p.project.parent?.location||"Not supplied"])}}]
  return {blocks,values:propertyDocumentValues(source.units),evidence:{items:source.items,projects:source.projects,allocations:allocations.map(row=>({...row,expiresAt:row.expiresAt.toISOString()}))}}
}
export function realEstateOrderDocuments(readFinancial:FinancialReader):DocumentProvider<OrderDocumentContext>[] {
  const base={address:"",contact:"",signatory:"Authorised signatory",terms:"",useTenantLogo:false,enabled:false}
  return [
    {sample:(content,catalog,company)=>samplePropertyDocument(content,catalog,company,true),templateCatalog:bookingTemplateCatalog,key:"real-estate.booking-intimation",name:"Booking intimation letter",code:"BI",modules:["realEstate","catalog"],requirements:["projects.read","catalogItems.read","unitReservations.read"],
      defaults:{...base,title:"Booking intimation letter", appearance:bookingAppearance, useTenantLogo:true, useCompanyDetails:true,
        opening:"We are pleased to confirm your booking. Please review the property details below.",
        terms:"Please refer to your accepted quotation and sales order for the agreed commercial terms and payment schedule. Unit allocation and payments are recorded separately."},
      async authorizeDownload(tx,actor,context){await authorizeProperties(tx,actor,context)},
      async blocks(tx,actor,context){const property=await propertyBlocks(tx,actor,context,false);return {blocks:[...orderDocumentBlocks(context,roles),...property.blocks],values:property.values,evidence:property.evidence}},
    },
    {sample:samplePropertyDocument,templateCatalog:{...orderTemplateCatalog,fields:[...orderTemplateCatalog.fields,...propertyDocumentFields],sections:[...orderTemplateCatalog.sections,propertyUnitsSection,{key:"financial-position",label:"Financial position",required:true},{key:"receivable-schedule",label:"Receivable schedule",required:true}]},key:"real-estate.unit-allotment",name:"Unit allotment letter",code:"UA",modules:["realEstate","catalog","receivables"],requirements:["projects.read","catalogItems.read","unitReservations.read","receivables.read","orderPayments.read"],defaults:{...base,title:"Unit allotment letter",opening:"This letter records the confirmed unit allocation and the commercial terms below."},
      async authorizeDownload(tx,actor,context){await authorizeProperties(tx,actor,context);await readFinancial(tx,actor,context.order.id)},
      async blocks(tx,actor,context){
        const property=await propertyBlocks(tx,actor,context,true),financial=await readFinancial(tx,actor,context.order.id),money=(value:string)=>formatDecimalCurrency(value,context.order.currency,context.snapshot)
        const blocks:DocumentBlock[]=financial.state==="UNOPENED"?[{key:"financial-position",title:"Financial position",paragraphs:["Receivables have not been opened. Amounts received and outstanding are not verified by this letter."]}]:[{key:"financial-position",title:"Financial position",table:{headings:["Recorded total","Received","Outstanding"],widths:[1,1,1],rows:[[money(financial.total!),money(financial.paid!),money(financial.outstanding!)]]}},{key:"receivable-schedule",title:"Receivable schedule",table:{headings:["Milestone","Due date","Amount","Received","Outstanding"],widths:[2,1.4,1.3,1.3,1.5],rows:financial.lines.map(row=>[row.label,row.dueOn??"Not set",money(row.amount),money(row.paid),money(row.outstanding)])}}]
        return {blocks:[...orderDocumentBlocks(context,roles),...property.blocks,...blocks],values:property.values,evidence:{...property.evidence,financial}}
      },
    },
  ]
}
