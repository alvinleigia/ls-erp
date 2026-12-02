import type { Prisma } from "@prisma/client"
import type { BusinessActor } from "../policy"
import type { BusinessModuleKey } from "../modules"

export type TemplateScope = { key: string; id: string }
export type ScopedTemplate = { version: number; content: Prisma.JsonValue }
// Owners retain native foreign keys, access rules and storage. Shared document
// settings know only the registered scope, never an industry's record model.
export type DocumentTemplateScope = {
  key: string; label: string; providerKeys: readonly string[]; modules: readonly BusinessModuleKey[]
  auditEntityType: string
  choices(tx: Prisma.TransactionClient, actor: BusinessActor, companyId: string, query: { q: string; page: number; pageSize: number }): Promise<{ items: { id: string; name: string }[]; total: number }>
  resolve(tx: Prisma.TransactionClient, actor: BusinessActor, companyId: string, id: string): Promise<{ id: string; name: string; archived: boolean }>
  latest(tx: Prisma.TransactionClient, tenantId: string, companyId: string, id: string, providerKey: string): Promise<ScopedTemplate | null>
  inherited(tx: Prisma.TransactionClient, tenantId: string, companyId: string, id: string, providerKey: string): Promise<ScopedTemplate | null>
  append(tx: Prisma.TransactionClient, data: { tenantId: string; companyId: string; scopeId: string; providerKey: string; version: number; content: Prisma.InputJsonValue; createdBy: string }): Promise<ScopedTemplate>
}
