import { QuotationList } from "@/modules/sales-documents/components/quotations"
export default async function Page({ searchParams }: { searchParams: Promise<{ dataset?: string }> }) { const { dataset } = await searchParams; return <QuotationList key={dataset || "all"} all /> }
