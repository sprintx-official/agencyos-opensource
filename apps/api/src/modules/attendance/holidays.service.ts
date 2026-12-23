import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { badRequest, notFound } from '../../shared/lib/http-error'

interface HolidayInput {
  name: string
  date: string
  days?: 0.5 | 1
  userIds?: string[]
}

async function validateHolidayTargets(tx: Prisma.TransactionClient, userIds: string[]) {
  if (userIds.length === 0) return
  const users = await tx.user.findMany({
    where: { id: { in: userIds }, role: { not: 'CLIENT' } },
    select: { id: true, deletedAt: true },
  })
  if (users.length !== userIds.length || users.some((user) => user.deletedAt !== null)) {
    throw badRequest('VALIDATION', 'Choose existing team members for this holiday')
  }
}

function audit(
  tx: Prisma.TransactionClient,
  userId: string,
  entityId: string,
  description: string,
) {
  return tx.activityLog.create({
    data: { userId, action: 'UPDATED', entityType: 'HOLIDAY', entityId, description },
  })
}

export const listHolidays = () => prisma.holiday.findMany({ orderBy: { date: 'asc' } })

export async function createHoliday(input: HolidayInput, actorUserId: string) {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await validateHolidayTargets(tx, input.userIds ?? [])
    const holiday = await tx.holiday.create({
      data: {
        name: input.name,
        date: new Date(input.date),
        days: input.days ?? 1,
        userIds: input.userIds ?? [],
        createdById: actorUserId,
      },
    })
    await audit(tx, actorUserId, holiday.id, `Created holiday ${holiday.name}`)
    return holiday
  })
}

export async function updateHoliday(holidayId: string, input: HolidayInput, actorUserId: string) {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    if (input.userIds !== undefined) await validateHolidayTargets(tx, input.userIds)
    const holiday = await tx.holiday.update({
      where: { id: holidayId },
      data: {
        name: input.name,
        date: new Date(input.date),
        ...(input.days === undefined ? {} : { days: input.days }),
        ...(input.userIds === undefined ? {} : { userIds: input.userIds }),
      },
    })
    await audit(tx, actorUserId, holiday.id, `Updated holiday ${holiday.name}`)
    return holiday
  })
}

export async function deleteHoliday(holidayId: string, actorUserId: string) {
  const holiday = await prisma.holiday.findUnique({
    where: { id: holidayId },
    select: { id: true, name: true },
  })
  if (!holiday) throw notFound('Holiday was not found')
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.holiday.delete({ where: { id: holidayId } })
    await audit(tx, actorUserId, holidayId, `Deleted holiday ${holiday.name}`)
    return { id: holidayId }
  })
}
