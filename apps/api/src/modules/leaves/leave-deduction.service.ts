import { Prisma } from '@prisma/client'
import type {
  AttendanceLeaveReason,
  CreateLeaveDeductionInput,
  LeaveDeductionDTO,
} from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { LeaveError } from './leave-error'
import { parseLeaveDate } from './leaves.policy'
import { assertLeaveTypeEnabled } from './leave-rules'

const deductionInclude = {
  user: { select: { firstName: true, lastName: true } },
  createdBy: { select: { firstName: true, lastName: true } },
} satisfies Prisma.LeaveDeductionInclude

type DeductionRow = Prisma.LeaveDeductionGetPayload<{ include: typeof deductionInclude }>

function toDeductionDTO(row: DeductionRow): LeaveDeductionDTO {
  return {
    id: row.id,
    userId: row.userId,
    userName: `${row.user.firstName} ${row.user.lastName}`,
    type: row.type,
    days: Number(row.days),
    date: row.date.toISOString().slice(0, 10),
    reason: row.reason,
    createdByName: `${row.createdBy.firstName} ${row.createdBy.lastName}`,
    createdAt: row.createdAt.toISOString(),
  }
}

export async function deductedDaysByType(
  db: Prisma.TransactionClient,
  userId: string,
  from: Date,
  to: Date,
  type?: AttendanceLeaveReason,
): Promise<Map<AttendanceLeaveReason, number>> {
  const rows = await db.leaveDeduction.groupBy({
    by: ['type'],
    where: { userId, date: { gte: from, lt: to }, ...(type ? { type } : {}) },
    _sum: { days: true },
  })
  return new Map(rows.map((row) => [row.type, Number(row._sum.days ?? 0)] as const))
}

export function yearBounds(year: number): { from: Date; to: Date } {
  return { from: new Date(Date.UTC(year, 0, 1)), to: new Date(Date.UTC(year + 1, 0, 1)) }
}

export async function listDeductions(userId?: string): Promise<LeaveDeductionDTO[]> {
  const rows = await prisma.leaveDeduction.findMany({
    where: userId ? { userId } : {},
    include: deductionInclude,
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    take: 500,
  })
  return rows.map(toDeductionDTO)
}

export async function createDeduction(
  input: CreateLeaveDeductionInput,
  createdById: string,
): Promise<LeaveDeductionDTO> {
  const employee = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { id: true },
  })
  if (!employee) throw new LeaveError('NOT_FOUND', 'Employee not found')
  assertLeaveTypeEnabled(input.type, parseLeaveDate(input.date))
  const row = await prisma.leaveDeduction.create({
    data: {
      userId: input.userId,
      type: input.type,
      days: new Prisma.Decimal(input.days),
      date: parseLeaveDate(input.date),
      reason: input.reason,
      createdById,
    },
    include: deductionInclude,
  })
  return toDeductionDTO(row)
}

export async function deleteDeduction(id: string): Promise<void> {
  const { count } = await prisma.leaveDeduction.deleteMany({ where: { id } })
  if (count === 0) throw new LeaveError('NOT_FOUND', 'Leave deduction not found')
}
