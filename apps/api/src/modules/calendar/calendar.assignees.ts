import { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'

export class CalendarEventValidationError extends Error {
  readonly code = 'VALIDATION_ERROR'
  readonly status = 400

  constructor(message: string) {
    super(message)
    this.name = 'CalendarEventValidationError'
  }
}

export const eventDetailInclude = {
  createdBy: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
  assignees: {
    select: { user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } } },
  },
} satisfies Prisma.CalendarEventInclude

type CalendarEventDetail = Prisma.CalendarEventGetPayload<{
  include: typeof eventDetailInclude
}>

export function uniqueAssignees(ids: unknown): string[] {
  const set = new Set<string>()
  if (Array.isArray(ids)) {
    for (const id of ids) if (typeof id === 'string') set.add(id)
  }
  return [...set]
}

export async function validateCalendarAssignees(ids: string[], required: boolean): Promise<void> {
  if (required && ids.length === 0) {
    throw new CalendarEventValidationError('Select at least one assignee')
  }
  if (ids.length === 0) return

  const users = await prisma.user.findMany({
    where: {
      id: { in: ids },
      deletedAt: null,
      status: 'ACTIVE',
      role: { not: 'CLIENT' },
    },
    select: { id: true },
  })
  if (users.length !== ids.length) {
    throw new CalendarEventValidationError('Selected assignees must be active internal users')
  }
}

export function normalizeCalendarEvent(event: CalendarEventDetail) {
  return { ...event, assignees: event.assignees.map((a) => a.user) }
}
