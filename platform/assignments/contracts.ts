export const ASSIGNMENT_BATCH_SIZE = 20
export const ASSIGNMENT_SELECTION_LIMIT = 100
export type AssignmentRecord = { id: string; version: number; label: string }
export type AssignmentResult = { id: string; status: "assigned" | "unchanged" | "skipped" | "notProcessed"; message: string; version?: number }
export type AssignmentResponse = { results: AssignmentResult[]; interrupted: boolean }
