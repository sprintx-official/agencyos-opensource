import { prisma } from '../../shared/lib/prisma'

async function getTrackedTaskHoursByDeliverable(deliverableIds: string[]) {
  const totals = new Map(deliverableIds.map((id) => [id, 0]))
  if (deliverableIds.length === 0) return totals

  const entries = await prisma.timeEntry.findMany({
    where: { task: { deliverableId: { in: deliverableIds } } },
    select: {
      hours: true,
      task: { select: { deliverableId: true } },
    },
  })

  for (const entry of entries) {
    const deliverableId = entry.task?.deliverableId
    if (!deliverableId) continue
    totals.set(deliverableId, (totals.get(deliverableId) ?? 0) + Number(entry.hours))
  }

  return totals
}

export async function attachTrackedTaskHours<T extends { id: string }>(deliverables: T[]) {
  const totals = await getTrackedTaskHoursByDeliverable(deliverables.map((row) => row.id))
  return deliverables.map((row) => ({
    ...row,
    trackedTaskHours: totals.get(row.id) ?? 0,
  }))
}
