import type { Prisma, PrismaClient } from "@prisma/client"
import { authorizeBusinessOperation } from "../access/operation"
import { satisfies } from "../access/policy"
import type { BusinessActor } from "../policy"
import { lockTenantOperations } from "../transactions/tenant-lock"
import { BusinessError } from "../policy"
import { moduleEnabled, type BusinessModuleKey } from "../modules"
import { recordDomainAuditEvent } from "@/lib/domain-audit"
import { documentKey, documentTemplateSchema,documentCatalogSchema,templatePreviewSchema, documentTemplateScopeSchema } from "./validation"
import type { DocumentContent } from "./validation"
import type { DocumentIdentity,DocumentPayload } from "./contracts"
import { starterDocumentLayout, validateDocumentLayout, type TemplateCatalog } from "./layout"
import { readDocumentBranding } from "../branding/read"
import { applyCompanyTypography, cleanTemplateFonts, companyDocumentSettingsSchema, resolveCompanyDocumentContent } from "../companies/document-settings"
export type DocumentTypeInfo = { companyDetails?: boolean; key: string; name: string; modules: readonly BusinessModuleKey[]; defaults: DocumentContent; templateCatalog: TemplateCatalog; sample: (content:DocumentContent,catalog:TemplateCatalog,company:{id:string;name:string})=>DocumentPayload }
import type { DocumentTemplateScope, TemplateScope } from "./template-scope"
import { z } from "zod"
export function createDocumentTemplateService(db: PrismaClient, identity: DocumentIdentity, providers: readonly DocumentTypeInfo[], scopes: readonly DocumentTemplateScope[] = []) {
  const registry=new Map(providers.map(row=>[row.key,row]))
  async function run<T>(write: boolean, operation: (tx: Prisma.TransactionClient,actor:BusinessActor) => Promise<T>) {
    return db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM "Tenant" WHERE id=${identity.tenantId} FOR UPDATE`
      await lockTenantOperations(tx,identity.tenantId)
      const actor=await authorizeBusinessOperation(tx,identity,write?["documentTemplates.read","documentTemplates.edit"]:"documentTemplates.read")
      if(write&&actor.role!=="ADMIN")throw new BusinessError(403,"A tenant administrator must publish company document templates.")
      return operation(tx,actor)
    },{isolationLevel:"ReadCommitted",maxWait:20000,timeout:20000})
  }
  async function resolveScope(tx:Prisma.TransactionClient,companyId:string,providerKey:string,scope:TemplateScope|undefined) {
    if(!scope)return undefined
    const owner=scopes.find(item=>item.key===scope.key&&item.providerKeys.includes(providerKey))
    if(!owner)throw new BusinessError(400,"Choose an available document template scope.")
    const actor=await authorizeBusinessOperation(tx,identity,"documentTemplates.read",owner.modules)
    const record=await owner.resolve(tx,actor,companyId,scope.id)
    return {owner,record}
  }
  async function latest(tx:Prisma.TransactionClient,companyId:string,providerKey:string,scope?:TemplateScope){
    const resolved=await resolveScope(tx,companyId,providerKey,scope)
    return resolved?resolved.owner.latest(tx,identity.tenantId,companyId,resolved.record.id,providerKey):tx.businessDocumentTemplate.findFirst({where:{tenantId:identity.tenantId,companyId,providerKey},orderBy:{version:"desc"}})
  }
  return {
    catalog(input:unknown={}) {
      const {q,page,pageSize}=documentCatalogSchema.parse(input)
      return run(false,async(tx,actor)=>{
        const [[population],flags]=await Promise.all([tx.$queryRaw<{items:{id:string;name:string}[];total:number}[]>`
          WITH permitted AS MATERIALIZED (SELECT id,name FROM app.document_template_companies(${identity.tenantId}) WHERE NOT archived AND strpos(lower(name),lower(${q}))>0),
          page AS (SELECT * FROM permitted ORDER BY name,id LIMIT ${pageSize} OFFSET ${(page-1)*pageSize})
          SELECT coalesce((SELECT jsonb_agg(p ORDER BY name,id) FROM page p),'[]'::jsonb) AS items,(SELECT count(*)::integer FROM permitted) AS total`,tx.tenantModule.findMany({where:{tenantId:identity.tenantId}})])
        const {items,total}=population
        return {items,total,page,pageSize,totalPages:Math.max(1,Math.ceil(total/pageSize)),scopes:scopes.filter(scope=>scope.modules.every(key=>moduleEnabled(flags,key))).map(({key,label,providerKeys})=>({key,label,providerKeys})),canPublish:actor.role==="ADMIN"&&satisfies(actor,"documentTemplates.edit"),providers:providers.filter(provider=>provider.modules.every(key=>moduleEnabled(flags,key))).map(({key,name})=>({key,name}))}
      })
    },
    scopeCatalog(input:unknown){
      const data=documentCatalogSchema.extend({companyId:z.string().min(1).max(100),providerKey:documentKey,scopeKey:documentKey}).parse(input)
      return run(false,async(tx,actor)=>{
        const owner=scopes.find(item=>item.key===data.scopeKey&&item.providerKeys.includes(data.providerKey))
        const provider=registry.get(data.providerKey)
        if(!owner||!provider)throw new BusinessError(400,"Choose an available document template scope.")
        await authorizeBusinessOperation(tx,identity,"documentTemplates.read",[...provider.modules,...owner.modules])
        const result=await owner.choices(tx,actor,data.companyId,data)
        return {...result,page:data.page,pageSize:data.pageSize,totalPages:Math.max(1,Math.ceil(result.total/data.pageSize))}
      })
    },
    get(companyId:string,providerKey:string,scope?:TemplateScope) {
      documentKey.parse(providerKey);if(scope)documentTemplateScopeSchema.parse(scope)
      return run(false,async(tx,actor)=>{
        const provider=registry.get(providerKey);if(!provider)throw new BusinessError(400,"Choose a registered document type.")
        await authorizeBusinessOperation(tx,identity,"documentTemplates.read",provider.modules)
        const resolvedScope=await resolveScope(tx,companyId,providerKey,scope)
        const current=await latest(tx,companyId,providerKey,scope)
        if(!current&&actor.role!=="ADMIN")throw new BusinessError(404,"Published document template not found.")
        const [company]=await tx.$queryRaw<{id:string;name:string;archived:boolean}[]>`SELECT * FROM app.document_template_companies(${identity.tenantId}) WHERE id=${companyId}`
        if(!company)throw new BusinessError(404,"Issuing company not found.")
        const inherited=resolvedScope&&!current?await resolvedScope.owner.inherited(tx,identity.tenantId,companyId,resolvedScope.record.id,providerKey)??await latest(tx,companyId,providerKey):null
        const content=(current?.content??(resolvedScope?{...((inherited?.content??provider.defaults) as DocumentContent),enabled:false}:provider.defaults)) as DocumentContent
        const settings=await tx.businessCompany.findFirst({where:{tenantId:identity.tenantId,id:companyId},select:{documentSettings:true}})
        const companySettings=companyDocumentSettingsSchema.parse(settings?.documentSettings??{})
        return {company,...(resolvedScope?{scope:{key:scope!.key,...resolvedScope.record}}:{}),providerKey,version:current?.version??0,companyPalette:provider.companyDetails===false?undefined:companySettings.palette,companyLetterhead:companySettings.letterhead,companyFooter:companySettings.footer,content:cleanTemplateFonts({...content,layout:content.layout??starterDocumentLayout(provider.templateCatalog)}),templateCatalog:provider.templateCatalog,companyDetailsAvailable:provider.companyDetails!==false,letterheadAvailable:provider.companyDetails!==false&&!!resolveCompanyDocumentContent(content,settings?.documentSettings??{}).appearance?.letterhead}
      })
    },
    async preview(input:unknown) {
      const data=templatePreviewSchema.parse(input),provider=registry.get(data.providerKey)
      if(!provider)throw new BusinessError(400,"Choose a registered document type.")
      const payload=await run(true,async tx=>{
        await authorizeBusinessOperation(tx,identity,["documentTemplates.read","documentTemplates.edit"],provider.modules)
        const company=await tx.businessCompany.findFirst({where:{tenantId:identity.tenantId,id:data.companyId,archived:false},select:{id:true,name:true,documentSettings:true}})
        if(!company)throw new BusinessError(404,"Choose an active issuing company.")
        const current=await latest(tx,company.id,provider.key,data.scope)
        if((current?.version??0)!==data.version)throw new BusinessError(409,"This template changed. Reload before previewing; your draft is retained.")
        if(provider.companyDetails===false&&data.content.useCompanyDetails)throw new BusinessError(400,"This document uses its approved tax issuer details.")
        if(provider.companyDetails===false&&(data.content.letterhead!==undefined||data.content.useCompanyFooter!==undefined))throw new BusinessError(400,"Use the approved tax document issuer, print and signature controls.")
        if(provider.companyDetails===false&&data.variant==="letterhead")throw new BusinessError(400,"Use the approved tax document print and signature controls.")
        const content=provider.companyDetails===false
          ? applyCompanyTypography(data.content,companyDocumentSettingsSchema.parse(company.documentSettings??{}).typography)
          : resolveCompanyDocumentContent(data.content,company.documentSettings)
        return {...provider.sample(content,provider.templateCatalog,company),branding:data.content.useTenantLogo?await readDocumentBranding(tx,identity.tenantId):null}
      })
      const {renderBusinessDocument}=await import("./pdf")
      return renderBusinessDocument(payload,true,data.variant)
    },
    publish(input:unknown) {
      const data=documentTemplateSchema.parse(input),provider=registry.get(data.providerKey)
      if(!provider)throw new BusinessError(400,"Choose a registered document type.")
      if(provider.companyDetails===false&&data.content.useCompanyDetails)throw new BusinessError(400,"This document uses its approved tax issuer details.")
      if(provider.companyDetails===false&&(data.content.letterhead!==undefined||data.content.useCompanyFooter!==undefined))throw new BusinessError(400,"Use the approved tax document issuer, print and signature controls.")
      if(data.content.layout)validateDocumentLayout(data.content.layout,provider.templateCatalog)
      return run(true,async tx=>{
        await authorizeBusinessOperation(tx,identity,["documentTemplates.read","documentTemplates.edit"],provider.modules)
        const company=await tx.businessCompany.findFirst({where:{tenantId:identity.tenantId,id:data.companyId,archived:false}})
        if(!company)throw new BusinessError(409,"Choose an active issuing company.")
        const resolvedScope=await resolveScope(tx,data.companyId,data.providerKey,data.scope)
        if(resolvedScope?.record.archived)throw new BusinessError(409,"Restore this project before publishing an override.")
        const before=await latest(tx,data.companyId,data.providerKey,data.scope)
        if((before?.version??0)!==data.version)throw new BusinessError(409,"This template changed. Reload before publishing; your draft is retained.")
        const values={tenantId:identity.tenantId,companyId:data.companyId,providerKey:data.providerKey,version:data.version+1,content:cleanTemplateFonts(data.content),createdBy:identity.userId}
        const row=resolvedScope?await resolvedScope.owner.append(tx,{...values,scopeId:resolvedScope.record.id}):await tx.businessDocumentTemplate.create({data:values})
        await recordDomainAuditEvent(tx,{tenantId:identity.tenantId,actorUserId:identity.userId,actorRole:"ADMIN",requestId:identity.requestId,entityType:resolvedScope?.owner.auditEntityType??"BusinessCompany",entityId:resolvedScope?.record.id??company.id,event:resolvedScope?"documentTemplate.project.published":"documentTemplate.published",after:{companyId:company.id,...(data.scope?{scope:data.scope}:{}),providerKey:data.providerKey,version:row.version,title:data.content.title,enabled:data.content.enabled}})
        return {version:row.version}
      })
    },
  }
}
