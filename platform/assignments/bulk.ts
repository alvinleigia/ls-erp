import { z } from "zod"
import { logger } from "@/lib/logger"
import { BusinessError } from "@/platform/policy"
import { ASSIGNMENT_BATCH_SIZE, type AssignmentResult, type AssignmentResponse } from "./contracts"

export const bulkAssignmentSchema = z.object({
  assignedUserId: z.string().trim().min(1).max(100),
  records: z.array(z.object({ id: z.string().trim().min(1).max(100), version: z.number().int().positive() }).strict()).min(1).max(ASSIGNMENT_BATCH_SIZE),
}).strict().refine(input => new Set(input.records.map(record => record.id)).size === input.records.length, { message: "Select each record only once.", path: ["records"] })

// Resource adapters own scoped authorization and one atomic audited write per row.
// A stale/blocked row may be skipped; an unexpected failure stops the batch.
export async function bulkAssign(input: unknown, authorize: () => Promise<unknown>,
  assign: (record: { id: string; version: number }, assignedUserId: string) => Promise<{ status: "assigned" | "unchanged"; version: number }>): Promise<AssignmentResponse> {
  const data = bulkAssignmentSchema.parse(input)
  await authorize()
  const results: AssignmentResult[] = []
  for (const record of data.records) {
    try {
      const result = await assign(record, data.assignedUserId)
      results.push({ id: record.id, ...result, message: result.status === "assigned" ? "Assigned." : "Already assigned to this staff member." })
    } catch (error) {
      if (error instanceof BusinessError && [400, 403, 404, 409].includes(error.status)) {
        results.push({ id: record.id, status: "skipped", message: error.message })
        continue
      }
      logger.error("bulk.assignment.interrupted", { recordId: record.id, error })
      for (const pending of data.records.slice(results.length)) results.push({ id: pending.id, status: "notProcessed", message: "Not processed. Refresh the list before retrying." })
      return { results, interrupted: true }
    }
  }
  return { results, interrupted: false }
}
