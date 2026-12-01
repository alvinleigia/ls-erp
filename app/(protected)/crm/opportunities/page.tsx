import { OpportunityViews } from "@/modules/crm/components/opportunity-views"
export default async function Page({ searchParams }: { searchParams: Promise<{ dataset?: string }> }) { const { dataset } = await searchParams; return <OpportunityViews key={dataset || "all"} /> }
