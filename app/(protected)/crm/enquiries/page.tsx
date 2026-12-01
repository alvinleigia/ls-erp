import { RecordList } from "@/modules/crm/components/record-list"
export default async function EnquiriesPage({ searchParams }: { searchParams: Promise<{ dataset?: string }> }) { const { dataset } = await searchParams; return <RecordList key={dataset || "all"} kind="enquiries" /> }
