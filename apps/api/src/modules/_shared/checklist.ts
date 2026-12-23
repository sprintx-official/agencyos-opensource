import { prisma } from '../../shared/lib/prisma'

export class ChecklistError extends Error {
  constructor(
    public code: 'NOT_FOUND' | 'CONFLICT' | 'VALIDATION',
    message: string,
  ) {
    super(message)
  }
}

export async function assertAssignableUser(userId: string): Promise<void> {
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, status: true },
  })
  if (!u) throw new ChecklistError('VALIDATION', `Assignee not found`)
  if (u.status !== 'ACTIVE')
    throw new ChecklistError('VALIDATION', 'Assignee is not an active user')
  if (u.role === 'CLIENT')
    throw new ChecklistError('VALIDATION', 'Assignee cannot be a client account')
}

export function parseDateOnly(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}
