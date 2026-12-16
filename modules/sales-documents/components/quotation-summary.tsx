"use client"
import { ArchiveBadge } from "@/components/erp/status-badge"
import { ParticipantInformationSummary } from "@/platform/participants/summary"
import { quotationDocumentLabels } from "../quotation-labels"
import { useTerminology } from "@/platform/terminology/provider"

import { AccessSummarySection } from "@/platform/access/record-view"
import { ReadOnlyFields } from "@/components/erp/record-detail"
import { Section } from "@/components/erp/section"
import { formatDateForDisplay } from "@/lib/date"
import { formatDecimalCurrency } from "@/lib/formatting"
import type { QuotationContent } from "../quotation-validation"
import type { QuotationSnapshot } from "../quotation-service"

// Saved documents display their immutable calculation, never a recalculated draft.
export function QuotationSummary({ value, snapshot, section, canEdit, name, archived, overviewSections }: {
  value: QuotationContent; snapshot?: QuotationSnapshot; section: "overview" | "pricing" | "payments" | "terms";
  canEdit: boolean; name?: string; archived?: boolean;
  overviewSections?: readonly ("document" | "customers" | "context" | "additional" | "totals")[];
}) {
  const term = useTerminology()
  const documentLabels = snapshot?.labels ?? quotationDocumentLabels()
  const money = (amount: string) => formatDecimalCurrency(amount, value.currency, snapshot)
  const calculation = snapshot?.calculation
  const chargeRows: { label: string; group: string; kind: string; value: string; basis: string; included: boolean; due: string; amount?: string | null }[] = calculation?.charges ?? [...value.charges, ...value.lines.flatMap(line => (line.charges || []).map(charge => ({ ...charge, label: `${line.description}: ${charge.label}`, basis: "LINE" })))]
  const overview = new Set(overviewSections ?? ["document", "customers", "context", "additional", "totals"])
  if (section === "overview") return <>
    {name !== undefined && <AccessSummarySection title="Template configuration" canEdit={canEdit} fields={[{ label: "Template name", value: name }, { label: "Status", value: <ArchiveBadge archived={!!archived} /> }]} />}
    {overview.has("document") && <AccessSummarySection sectionKey="Document details" title={term("salesDocuments.quotation.singular", "Document details", "{label} details")} canEdit={canEdit} fields={[
      { label: "Title", value: value.title }, { label: "Supplier", value: value.supplierName },
      { label: "Currency", value: value.currency }, { label: "Website", value: value.website },
      { label: "Booking date on quotation", value: formatDateForDisplay(value.bookingDate, snapshot?.dateFormat) }, { label: "Valid until", value: formatDateForDisplay(value.validUntil, snapshot?.dateFormat) },
      { label: "Registration", value: value.registration }, { label: "Registration URL", value: value.registrationUrl },
      { label: "Logo", value: value.logoDataUrl ? "Included in document" : "None" },
    ]} />}
    {overview.has("customers") && snapshot?.participants && <ParticipantInformationSummary value={snapshot.participants} />}
    {overview.has("context") && snapshot && <Section title={snapshot.participants ? "Sales context" : documentLabels.parties}><ReadOnlyFields fields={[
      ...(!snapshot.participants ? [{ label: documentLabels.customer, value: snapshot.customer.name }, { label: "Email", value: snapshot.customer.email }, { label: "Phone", value: snapshot.customer.phone }] : []),
      { label: documentLabels.opportunity, value: snapshot.opportunity },
      ...snapshot.context,
    ]} /></Section>}
    {overview.has("additional") && <AccessSummarySection title="Additional details" canEdit={canEdit} fields={value.details}>{!value.details.length && <p className="text-sm text-muted-foreground">No additional details.</p>}</AccessSummarySection>}
    {overview.has("totals") && calculation && <Section title="Calculated summary"><ReadOnlyFields fields={[
      { label: "Base price", value: money(calculation.base) }, { label: "Included charges", value: money(calculation.included) },
      { label: "Discount", value: money(calculation.discount) }, { label: "Total consideration", value: money(calculation.consideration) },
      { label: "Extra charges", value: money(calculation.extras) }, { label: "Total known amount", value: money(calculation.totalKnown) },
    ]} />{calculation.hasPending && <p className="text-sm text-muted-foreground">Pending charges are excluded from the known total.</p>}</Section>}
  </>
  if (section === "pricing") return <>
    <AccessSummarySection title="Price and discount" canEdit={canEdit} fields={[{ label: "Discount", value: money(value.discount) }]}>
      <DetailTable headings={["Description", "Quantity", "Unit", "Rate", ...(calculation ? ["Amount"] : [])]} rows={value.lines.map((line, index) => [line.description, line.quantity, line.unit, money(line.rate), ...(calculation ? [money(calculation.lines[index].amount)] : [])])} />
    </AccessSummarySection>
    <AccessSummarySection title="Charges" canEdit={canEdit} fields={[]}>
      <DetailTable headings={["Charge", "Group", "Basis", "Value", "Treatment", "Payment condition", ...(calculation ? ["Amount"] : [])]} rows={chargeRows.map(charge => [charge.label, charge.group, charge.kind === "PERCENT" ? charge.basis === "LINE" ? "This item line price" : charge.basis === "BASE" ? "Base price" : "Consideration" : charge.kind === "FIXED" ? "Fixed" : "Pending", charge.kind === "TBD" ? "Pending" : charge.kind === "PERCENT" ? `${charge.value}%` : money(charge.value), charge.included ? "Included" : "Extra", charge.due, ...(calculation ? [charge.amount == null ? "Pending" : money(charge.amount)] : [])])} />
    </AccessSummarySection>
  </>
  if (section === "payments") return <AccessSummarySection sectionKey="Instalment schedule" title={snapshot ? documentLabels.paymentSchedule : term("paymentPlans.paymentPlan.singular", "Instalment schedule")} canEdit={canEdit} fields={[]} help={<div><p className="font-medium">Payment schedule</p>Percentages apply to total consideration. Extra charges follow their own payment conditions.</div>}>

    <DetailTable headings={["Instalment", value.instalments[0]?.fixedAmount ? "Fixed amount" : "Percentage", "Days from booking", "Note", ...(calculation ? ["Due date", "Amount"] : [])]} rows={value.instalments.map((item, index) => [item.label, item.fixedAmount ? money(item.fixedAmount) : `${item.percent}%`, String(item.days), item.note, ...(calculation ? [formatDateForDisplay(calculation.instalments[index].dueDate, snapshot?.dateFormat), money(calculation.instalments[index].amount)] : [])])} />
  </AccessSummarySection>
  return <>
    <AccessSummarySection title="Bank details" canEdit={canEdit} fields={Object.entries({ accountName: "Account name", accountNumber: "Account number", accountType: "Account type", bankName: "Bank", branch: "Branch", routingCode: "IFSC / routing code" }).map(([key, label]) => ({ label, value: value.bank[key as keyof typeof value.bank] }))} />
    <AccessSummarySection title="Terms and remarks" canEdit={canEdit} fields={[{ label: "Terms / remarks", value: value.terms }]} />
  </>
}

function DetailTable({ headings, rows }: { headings: string[]; rows: string[][] }) {
  if (!rows.length) return <p className="text-sm text-muted-foreground">None added.</p>
  return <div className="max-w-full overflow-x-auto rounded-lg border"><table className="erp-table"><thead><tr>{headings.map(heading => <th key={heading} className="px-4">{heading}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index} className="border-t">{row.map((cell, column) => <td key={column} className="max-w-xs whitespace-pre-wrap break-words px-4">{cell || "—"}</td>)}</tr>)}</tbody></table></div>
}
