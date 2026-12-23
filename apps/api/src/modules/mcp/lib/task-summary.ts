import { agencyOsEntityUrl } from './app-url'

export function mapTaskSummaryItem(t: any) {
  const assignedTo = t.assignedTo
  return {
    id: t.id,
    appUrl: agencyOsEntityUrl({ type: 'task', id: t.id }),
    name: t.title,
    status: t.status,
    assignee: assignedTo
      ? { id: assignedTo.id, name: `${assignedTo.firstName} ${assignedTo.lastName}`.trim() }
      : null,
    dueDate: t.dueDate?.toISOString() ?? null,
    completedAt: t.completedAt?.toISOString() ?? null,
    deliverableId: t.deliverableId,
    createdAt: t.createdAt.toISOString(),
  }
}
