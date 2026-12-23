import type { TaskStatus } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'

interface TaskStatusDuration {
  status: TaskStatus
  ms: number
}

interface StatusTransition {
  at: Date
  from: string | null
  to: string | null
}

// Transitions recorded before metadata carried `from`/`to` are skipped; DONE accrues no time
export function computeStatusDurations(input: {
  createdAt: Date
  completedAt: Date | null
  currentStatus: TaskStatus
  transitions: StatusTransition[]
  now?: number
}): TaskStatusDuration[] {
  const transitions = [...input.transitions]
    .filter((transition) => transition.to)
    .sort((a, b) => a.at.getTime() - b.at.getTime())

  const endsAt = input.completedAt ? input.completedAt.getTime() : (input.now ?? Date.now())
  let status = (transitions[0]?.from as TaskStatus | null) ?? input.currentStatus
  let cursor = input.createdAt.getTime()
  const totals = new Map<TaskStatus, number>()

  for (const transition of transitions) {
    totals.set(status, (totals.get(status) ?? 0) + Math.max(transition.at.getTime() - cursor, 0))
    cursor = transition.at.getTime()
    status = transition.to as TaskStatus
  }
  totals.set(status, (totals.get(status) ?? 0) + Math.max(endsAt - cursor, 0))

  return [...totals.entries()]
    .filter(([, ms]) => ms > 0)
    .map(([status, ms]) => ({ status, ms }))
    .sort((a, b) => b.ms - a.ms)
}

export async function loadStatusDurations(task: {
  id: string
  createdAt: Date
  completedAt: Date | null
  status: TaskStatus
}): Promise<TaskStatusDuration[]> {
  // The shared prisma client is typed `any`, so the row shape is asserted here to keep
  // `noImplicitAny` happy under a clean build.
  const rows = (await prisma.activityLog.findMany({
    where: {
      entityType: 'TASK',
      entityId: task.id,
      metadata: { path: ['field'], equals: 'status' },
    },
    select: { createdAt: true, metadata: true },
    orderBy: { createdAt: 'asc' },
  })) as Array<{ createdAt: Date; metadata: unknown }>

  const transitions: StatusTransition[] = rows.map((row) => {
    const metadata = (row.metadata ?? {}) as { from?: unknown; to?: unknown }
    return {
      at: row.createdAt,
      from: typeof metadata.from === 'string' ? metadata.from : null,
      to: typeof metadata.to === 'string' ? metadata.to : null,
    }
  })

  return computeStatusDurations({
    createdAt: task.createdAt,
    completedAt: task.completedAt,
    currentStatus: task.status,
    transitions,
  })
}
