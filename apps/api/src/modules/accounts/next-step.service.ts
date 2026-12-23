import { prisma } from '../../shared/lib/prisma'

export async function setNextStep(params: {
  accountId: string
  text: string | null
  dueAt?: Date | null
}) {
  return prisma.account.update({
    where: { id: params.accountId },
    data: {
      nextStep: params.text,
      nextStepDueAt: params.dueAt ?? null,
    },
  })
}
