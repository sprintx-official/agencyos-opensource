import type { Prisma } from '@prisma/client'

export function accountTaskWhere(accountId: string): Prisma.TaskWhereInput {
  return {
    OR: [{ accountId }, { project: { accountId } }, { deliverable: { project: { accountId } } }],
  }
}
