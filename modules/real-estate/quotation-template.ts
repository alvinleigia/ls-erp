import type { Prisma } from "@prisma/client"
import { BusinessError, type BusinessActor } from "@/platform/policy"
import { permits } from "@/platform/access/policy"
import type { DocumentTemplateScope } from "@/platform/documents/template-scope"
import { documentContentSchema } from "@/platform/documents/validation"
import { resolveCompanyDocumentContent } from "@/platform/companies/document-settings"
import type { QuotationCompanyDesign } from "@/modules/sales-documents/company-template"
import { activeProjectBranch, withProjectPaths } from "./hierarchy"
import { projectScope } from "./access"
import { realEstateEnabled } from "./sales-context"

export const realEstateQuotationTemplateScope:DocumentTemplateScope={
  key:"real-estate-project",label:"Project",providerKeys:["quotation"],modules:["realEstate"],auditEntityType:"RealEstateProject",
  async choices(tx,actor,companyId,{q,page,pageSize}){
    if(!permits(actor,"projects.read"))throw new BusinessError(403,"Project Read access is required to configure project designs.")
    const where={AND:[projectScope(actor),{office:{companyId},archived:false,...activeProjectBranch,OR:[{name:{contains:q,mode:"insensitive" as const}},{code:{contains:q,mode:"insensitive" as const}}]}]}
    const [rows,total]=await Promise.all([tx.realEstateProject.findMany({where,select:{id:true,name:true},orderBy:[{name:"asc"},{id:"asc"}],skip:(page-1)*pageSize,take:pageSize}),tx.realEstateProject.count({where})])
    return {items:(await withProjectPaths(tx,actor.tenantId,rows)).map(row=>({id:row.id,name:row.pathName})),total}
  },
  async resolve(tx,actor,companyId,id){
    if(!permits(actor,"projects.read"))throw new BusinessError(403,"Project Read access is required to configure project designs.")
    const row=await tx.realEstateProject.findFirst({where:{AND:[projectScope(actor),{id,office:{companyId}}]},select:{id:true,name:true,archived:true}})
    if(!row)throw new BusinessError(404,"Choose a project belonging to this issuing company that you can access.")
    return row
  },
  latest:(tx,tenantId,companyId,projectId,providerKey)=>tx.realEstateQuotationTemplate.findFirst({where:{tenantId,companyId,projectId,providerKey},orderBy:{version:"desc"}}),
  async inherited(tx,tenantId,companyId,id,providerKey){
    const rows=await tx.realEstateProjectAncestor.findMany({where:{tenantId,descendantId:id,distance:{gt:0},ancestor:{archived:false,office:{companyId}}},orderBy:{distance:"asc"},select:{ancestor:{select:{quotationTemplates:{where:{tenantId,companyId,providerKey},orderBy:{version:"desc"},take:1}}}}})
    for(const row of rows){const template=row.ancestor.quotationTemplates[0];if(template&&documentContentSchema.parse(template.content).enabled)return template}
    return null
  },
  append:(tx,{scopeId,...data})=>tx.realEstateQuotationTemplate.create({data:{...data,projectId:scopeId}}),
}

// The caller has authorized this opportunity. The narrow database projection
// independently checks its office/sharing boundaries without granting directory
// access to staff who may use, but cannot configure, a published project design.
export async function realEstateQuotationDesign(tx:Prisma.TransactionClient,actor:BusinessActor,opportunityId:string,company:{id:string;settings:unknown}):Promise<QuotationCompanyDesign|null>{
  if(!await realEstateEnabled(tx,actor.tenantId))return null
  const [row]=await tx.$queryRaw<{projectId:string;name:string;version:number;content:Prisma.JsonValue}[]>`SELECT * FROM app.quotation_project_design(${actor.tenantId},${opportunityId})`
  if(!row)return null
  return {companyId:company.id,scope:{key:"real-estate-project",id:row.projectId,name:row.name},version:row.version,content:resolveCompanyDocumentContent(documentContentSchema.parse(row.content),company.settings)}
}
