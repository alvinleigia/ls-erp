"use client"
import { startRequest } from "@/lib/start-request"
import { SectionTabs } from "@/components/erp/section-tabs"
import { useCallback,useEffect,useId,useState } from "react"
import { CheckCircle2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea,Select,Checkbox } from "@/components/erp/controls"
import { RecordSelect } from "@/components/erp/record-select"
import { FormField } from "@/components/form-field"
import { Section } from "@/components/erp/section"
import { pageClass } from "@/components/erp/page"
import { AccessPageHeader } from "@/platform/access/record-page"
import { ReloadDraft } from "@/components/erp/reload-draft"
import { useFormErrors } from "@/hooks/use-form-errors"
import { documentContentSchema,type DocumentContent } from "./validation"
import { DocumentLetterheadControls } from "./letterhead-controls"
import type { DocumentPalette } from "./appearance"
import { cleanTemplateFonts } from "../companies/document-settings"
import { DocumentAppearanceControls } from "./appearance-controls"
import { DocumentLayoutEditor } from "./layout-editor"
import { documentValueKey,editableDocumentLayout,inlineDocumentWording,starterDocumentLayout,validateDocumentLayout,type TemplateCatalog } from "./layout"
import type { CompanyLetterhead, DocumentVariant } from "./letterhead"
type Template={scope?:{key:string;id:string;name:string;archived:boolean};company:{id:string;name:string;archived:boolean};providerKey:string;version:number;content:DocumentContent;templateCatalog:TemplateCatalog;companyDetailsAvailable?:boolean;letterheadAvailable?:boolean;companyLetterhead?:CompanyLetterhead;companyPalette?:DocumentPalette;companyFooter?:string}
type Catalog={scopes?:{key:string;label:string;providerKeys:string[]}[];items:{id:string;name:string}[];total:number;providers:{key:string;name:string}[];canPublish:boolean}
const textFields=[['title','Document title'],['opening','Opening paragraph'],['terms','Terms and notes'],['address','Issuing company address'],['contact','Office contact details'],['signatory','Signatory caption']] as const
export function DocumentTemplateControls(){
  const [catalog,setCatalog]=useState<Catalog>(),[companyId,setCompanyId]=useState(""),[providerKey,setProviderKey]=useState(""),[scopeKey,setScopeKey]=useState(""),[scopeId,setScopeId]=useState(""),[row,setRow]=useState<Template>(),[content,setContent]=useState<DocumentContent>(),[reviewed,setReviewed]=useState(false),[operation,setOperation]=useState<"publish"|"preview"|"reload"|null>(null),[error,setError]=useState(""),[success,setSuccess]=useState("")
  const statusId=useId(),busy=operation!==null,dirty=!!row&&!!content&&documentValueKey(row.content)!==documentValueKey(content)
  const letterheadAvailable=row?.companyDetailsAvailable!==false&&(content?.letterhead?.enabled??row?.companyLetterhead?.enabled??row?.letterheadAvailable)
  const hasDraft=!!row&&(row.version===0||dirty),readOnly=!catalog?.canPublish||!!row?.company.archived||!!row?.scope?.archived
  const {errors,setErrors,clearErrors,setErrorsFromResponse}=useFormErrors<keyof DocumentContent>()
  useEffect(()=>{const c=new AbortController();fetch('/api/document-templates/catalog',{signal:c.signal,cache:'no-store'}).then(async r=>{const data=await r.json();if(!r.ok)throw Error(data.error);if(c.signal.aborted)return;setCatalog(data);if(data.total===1)setCompanyId(data.items[0].id);setProviderKey(data.providers[0]?.key??'')}).catch(e=>{if(!c.signal.aborted)setError(e.message)});return()=>c.abort()},[])
  const load=useCallback(async(signal?:AbortSignal)=>{
    if(!companyId||!providerKey||scopeKey&&!scopeId)return
    const r=await fetch(`/api/document-templates?${new URLSearchParams({companyId,providerKey,...(scopeKey?{scopeKey,scopeId}:{})})}`,{signal,cache:'no-store'}),data=await r.json();if(!r.ok)throw Error(data.error)
    if(signal?.aborted)return
    const parsed=cleanTemplateFonts(documentContentSchema.parse(data.content))
    const saved={...parsed,layout:inlineDocumentWording(editableDocumentLayout(parsed.layout??starterDocumentLayout(data.templateCatalog),data.templateCatalog,parsed.appearance?.titleAlign,data.companyDetailsAvailable!==false),parsed)}
    setRow({...data,content:saved});setContent(saved);setReviewed(false);setError('');setSuccess('');clearErrors()
  },[companyId,providerKey,scopeKey,scopeId,clearErrors])
  useEffect(()=>startRequest(signal => {
    setRow(undefined);setContent(undefined);load(signal).catch(e=>{if(!signal.aborted)setError(e.message)});
  }),[load])
  function change<K extends keyof DocumentContent>(key:K,value:DocumentContent[K]){if(!content||busy||readOnly)return;setContent({...content,[key]:value});setReviewed(false);setSuccess('');setErrors(previous=>({...previous,[key]:''}))}
  async function publish(){
    if(!row||!content||busy||readOnly||!hasDraft||!reviewed)return
    const parsed=documentContentSchema.safeParse(content)
    if(!parsed.success){setErrors(Object.fromEntries(parsed.error.issues.map(issue=>[issue.path[0],issue.message])) as Record<keyof DocumentContent,string>);setError('Please check the highlighted fields.');return}
    try{if(parsed.data.layout)validateDocumentLayout(parsed.data.layout,row.templateCatalog)}catch(e){setError((e as Error).message);return}
    setOperation('publish');setError('');setSuccess('');clearErrors()
    try{
      const r=await fetch('/api/document-templates',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({companyId,providerKey,...(scopeKey?{scope:{key:scopeKey,id:scopeId}}:{}),version:row.version,content:parsed.data,reviewed})}),data=await r.json()
      if(!r.ok){setErrorsFromResponse(data);throw Error(data.error)}
      setRow({...row,version:data.version,content:parsed.data});setContent(parsed.data);setReviewed(false)
      const message=`Version ${data.version} published successfully. ${parsed.data.enabled?'Enabled for new documents.':row.scope?'Using the inherited design.':'New issuance is disabled.'}`
      setSuccess(message);toast.success(message)
    }catch(e){setError((e as Error).message)}finally{setOperation(null)}
  }
  async function reload(){if(busy)return;setOperation('reload');setError('');try{await load()}catch(e){setError((e as Error).message)}finally{setOperation(null)}}
  async function preview(variant:DocumentVariant="digital"){
    if(!row||!content||busy||readOnly)return
    setOperation('preview');setError('')
    try{
      const r=await fetch('/api/document-templates/preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({companyId,providerKey,...(scopeKey?{scope:{key:scopeKey,id:scopeId}}:{}),version:row.version,content,...(variant==="letterhead"?{variant}:{})})})
      if(!r.ok){const data=await r.json();setErrorsFromResponse(data);throw Error(data.error)}
      const url=URL.createObjectURL(await r.blob()),link=document.createElement('a');link.href=url;link.download=variant==="letterhead"?'template-letterhead-preview.pdf':'template-sample-preview.pdf';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
    }catch(e){setError((e as Error).message)}finally{setOperation(null)}
  }
  return <div className={pageClass}><AccessPageHeader title="Company document templates" description="Publish reviewed wording for the company that issues the order. Earlier versions and issued files remain fixed."/>
    <Section title="Issuing company and document"><div className="grid gap-4 md:grid-cols-2"><FormField id="document-company" label="Issuing company"><RecordSelect id="document-company" endpoint="/api/document-templates/catalog" value={companyId} selected={row?{value:row.company.id,label:row.company.name+(row.company.archived?' (archived)':'')}:undefined} onChange={value=>{setCompanyId(value);setScopeId("")}} disabled={busy||dirty} /></FormField><FormField id="document-type" label="Document type"><Select id="document-type" value={providerKey} onValueChange={value=>{setProviderKey(value);setScopeKey("");setScopeId("")}} disabled={busy||dirty}>{catalog?.providers.map(provider=><option key={provider.key} value={provider.key}>{provider.name}</option>)}</Select></FormField>
      {!!catalog?.scopes?.some(scope=>scope.providerKeys.includes(providerKey))&&<FormField id="document-scope" label="Applies to"><Select id="document-scope" value={scopeKey||"company"} disabled={busy||dirty} onValueChange={value=>{setScopeKey(value==="company"?"":value);setScopeId("")}}><option value="company">Company default</option>{catalog.scopes.filter(scope=>scope.providerKeys.includes(providerKey)).map(scope=><option key={scope.key} value={scope.key}>{scope.label} override</option>)}</Select></FormField>}
      {scopeKey&&<FormField id="document-scope-record" label={catalog?.scopes?.find(scope=>scope.key===scopeKey)?.label??"Project"} help="Uses this design for the selected project and its descendants unless a nearer override is enabled. Disabling it restores the inherited design."><RecordSelect id="document-scope-record" endpoint={`/api/document-templates/scopes?${new URLSearchParams({companyId,providerKey,scopeKey})}`} value={scopeId} selected={row?.scope?{value:row.scope.id,label:row.scope.name}:undefined} onChange={setScopeId} disabled={!companyId||busy||dirty}/></FormField>}
    </div></Section>
    {error&&(!row||!content)&&<p role="alert" className="text-destructive">{error}</p>}
    {row&&content&&<Section title={`${row.scope?.name??row.company.name} - version ${row.version}`} description={dirty?`Unpublished changes. Publishing will create version ${row.version+1}.`:row.version?`Published version ${row.version}. ${row.content.enabled?'Enabled for new documents.':row.scope?'Uses the inherited design.':'New issuance is disabled.'}`:row.scope?'No project override has been published. Inherited formatting is the starting point.':'No template has been published. Review these starter values before publishing version 1.'} descriptionDisplay="inline" help={<div><p className="font-medium">Published templates</p>Publishing creates a new version. Earlier versions and issued files remain fixed. Corrections to issued files use their replacement flow.{readOnly&&<p className="mt-2">Published wording is read-only here. A tenant administrator publishes new versions for active issuing companies.</p>}</div>}>
<div className="[&>[data-record-tabs]>[role=tablist]]:grid [&>[data-record-tabs]>[role=tablist]]:grid-cols-2 sm:[&>[data-record-tabs]>[role=tablist]]:flex">
<SectionTabs scope="document-template-editor" keepMounted validationErrors={errors} tabs={[{value:'overview',label:'Content',content:<div className="space-y-5"><FormField id="document-title" label="Document title" error={errors.title}><Input id="document-title" value={content.title} disabled={busy||readOnly} onChange={event=>change('title',event.target.value)}/></FormField>{content.layout&&<div className="space-y-3"><h3 className="font-medium">Document body</h3>{errors.layout&&<p role="alert" className="text-sm text-destructive">{errors.layout}</p>}<DocumentLayoutEditor key={`${companyId}:${providerKey}:${scopeKey}:${scopeId}`} value={content.layout} catalog={row.templateCatalog} includeIssuer={row.companyDetailsAvailable!==false} documentTitle={content.title} appearance={content.appearance} starterWording={content} disabled={busy||readOnly} onChange={value=>change('layout',inlineDocumentWording(value,content))}/></div>}</div>},{value:'company',label:'Company',content:<>{row.companyDetailsAvailable!==false&&<label className="mb-4 flex items-center gap-2"><Checkbox checked={!!content.useCompanyDetails} disabled={busy||readOnly} onChange={e=>change('useCompanyDetails',e.target.checked)}/>Use saved company document details</label>}{content.useCompanyDetails&&<p className="mb-4 text-sm text-muted-foreground">Address, contact and signatory caption come from company settings. Footer inheritance is controlled under PDF style.{catalog?.canPublish&&<> <a className="underline" href={`/settings/companies/${companyId}`}>Edit company details</a></>}</p>}<fieldset disabled={busy||readOnly} className="grid gap-5 md:grid-cols-2">{!content.useCompanyDetails&&textFields.filter(([key])=>["address","contact","signatory"].includes(key)).map(([key,label])=><FormField key={key} id={`document-${key}`} label={label} error={errors[key]} className={['opening','terms'].includes(key)?'md:col-span-2':undefined}>{['opening','terms','address','contact'].includes(key)?<Textarea id={`document-${key}`} disabled={!!content.useCompanyDetails&&["address","contact"].includes(key)} value={content[key]} rows={key==='terms'?8:3} onChange={e=>change(key,e.target.value)} />:<Input id={`document-${key}`} disabled={!!content.useCompanyDetails&&key==='signatory'} value={content[key]} onChange={e=>change(key,e.target.value)} />}</FormField>)}<label className="flex items-center gap-2"><Checkbox checked={content.useTenantLogo} onChange={e=>change('useTenantLogo',e.target.checked)}/>Use the tenant document logo for this company</label></fieldset></>},{value:'style',label:'PDF style',content:<DocumentAppearanceControls companyPalette={row.companyPalette} value={content.appearance} footerReadOnly={content.useCompanyFooter??!!content.useCompanyDetails} companyFooter={row.companyFooter} onCompanyFooterChange={row.companyDetailsAvailable!==false?value=>change('useCompanyFooter',value):undefined} disabled={busy||readOnly} onChange={value=>change('appearance',value)}/>},...(row.companyDetailsAvailable!==false?[{value:'printing',label:'Printing',content:<><DocumentLetterheadControls value={content.letterhead} companyDefault={row.companyLetterhead} disabled={busy||readOnly} onChange={value=>change('letterhead',value)}/>{errors.letterhead&&<p role="alert" data-field-error="template-letterhead-mode" className="text-sm text-destructive">{errors.letterhead}</p>}</>}]:[])]}/>
</div>
{!readOnly&&<div className="mt-6 space-y-4 border-t pt-5">
        <h3 className="text-sm font-semibold">Preview and publish</h3>
        {success&&<div role="status" className="flex items-start gap-2 text-sm"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-teal-800 dark:text-teal-300" aria-hidden="true"/><p className="font-medium">{success}</p></div>}
        {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
        <label className="flex items-center gap-2"><Checkbox checked={content.enabled} disabled={busy||readOnly} onChange={e=>change('enabled',e.target.checked)}/>{row.scope?"Use this project override":"Enable new issuance with this version"}</label>
        <p id={statusId} className="text-sm text-muted-foreground">{hasDraft?`Review the wording, company details and enablement before publishing version ${row.version+1}.`:'All changes are published. Edit the template to create a new version.'}</p>
        {hasDraft&&<label className="flex items-start gap-2"><Checkbox checked={reviewed} disabled={busy} onChange={e=>setReviewed(e.target.checked)}/>I have reviewed the wording, company details and enablement for this version.</label>}
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between"><div className="flex flex-wrap gap-2"><Button variant="outline" loading={operation==='preview'} loadingText="Preparing sample..." disabled={busy} onClick={()=>void preview()}>Download sample preview</Button>{letterheadAvailable&&<Button variant="outline" disabled={busy} onClick={()=>void preview("letterhead")}>Preview letterhead PDF</Button>}</div><div className="flex flex-wrap items-center gap-2">{dirty?<ReloadDraft disabled={busy} onReload={()=>void reload()}/>:<Button variant="ghost" loading={operation==='reload'} loadingText="Refreshing..." disabled={busy} onClick={()=>void reload()}>Refresh template</Button>}<Button loading={operation==='publish'} loadingText="Publishing..." disabled={busy||!hasDraft||!reviewed} aria-describedby={statusId} onClick={publish}>{hasDraft?'Publish template version':`Published version ${row.version}`}</Button></div></div>
      </div>}
</Section>}
  </div>
}
