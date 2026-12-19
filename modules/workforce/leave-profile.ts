import type { Prisma } from "@prisma/client"

// The requests list and its options load in parallel on a staff member's first visit.
// Keep existing profiles untouched, including their manager and scheduling settings.
export async function getOrCreateLeaveProfile(
  db: Pick<Prisma.TransactionClient, "staffProfile">,
  tenantId: string,
  userId: string,
) {
  const lookup = { where: { userId, user: { tenantId } }, select: { id: true } } as const
  const profile = await db.staffProfile.findFirst(lookup)
  if (profile) return profile

  // ON CONFLICT DO NOTHING also leaves a caller's transaction usable if another
  // request won the insert. Read the winning row through the same tenant scope.
  await db.staffProfile.createMany({ data: [{ userId }], skipDuplicates: true })
  return db.staffProfile.findFirstOrThrow(lookup)
}
