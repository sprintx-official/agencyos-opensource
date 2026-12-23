import type { Prisma } from '@prisma/client'
import type { LeaveAllocationDTO, LeaveRequestDTO } from '@agencyos/types'

export const leaveRequestInclude = {
  user: { select: { firstName: true, lastName: true } },
  approver: { select: { firstName: true, lastName: true } },
  managerApprovedBy: { select: { firstName: true, lastName: true } },
} satisfies Prisma.LeaveRequestInclude

type RequestRow = Prisma.LeaveRequestGetPayload<{ include: typeof leaveRequestInclude }>

function dateOnly(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function toRequestDTO(r: RequestRow): LeaveRequestDTO {
  return {
    id: r.id,
    userId: r.userId,
    userName: `${r.user.firstName} ${r.user.lastName}`,
    type: r.type,
    kind: r.kind,
    half: r.half,
    startDate: dateOnly(r.startDate),
    endDate: dateOnly(r.endDate),
    shortStart: r.shortStart,
    shortEnd: r.shortEnd,
    totalDays: Number(r.totalDays),
    isUnpaid: r.isUnpaid,
    reason: r.reason,
    status: r.status,
    approverId: r.approverId,
    approverName: r.approver ? `${r.approver.firstName} ${r.approver.lastName}` : null,
    decidedAt: r.decidedAt ? r.decidedAt.toISOString() : null,
    decisionNote: r.decisionNote,
    managerUserId: r.managerUserId,
    managerApprovedById: r.managerApprovedById,
    managerApprovedByName: r.managerApprovedBy
      ? `${r.managerApprovedBy.firstName} ${r.managerApprovedBy.lastName}`
      : null,
    managerApprovedAt: r.managerApprovedAt ? r.managerApprovedAt.toISOString() : null,
    managerDecisionNote: r.managerDecisionNote,
    stage:
      r.status !== 'PENDING'
        ? null
        : r.managerUserId && !r.managerApprovedAt
          ? 'AWAITING_MANAGER'
          : 'AWAITING_HR',
    createdAt: r.createdAt.toISOString(),
  }
}

type AllocationRow = Pick<
  Prisma.LeaveAllocationGetPayload<object>,
  'id' | 'userId' | 'year' | 'type' | 'totalDays' | 'usedAdjustment' | 'note'
>

export function toAllocationDTO(a: AllocationRow, computedUsed: number): LeaveAllocationDTO {
  const total = Number(a.totalDays)
  const used = Math.max(0, computedUsed + Number(a.usedAdjustment ?? 0))
  return {
    id: a.id,
    userId: a.userId,
    year: a.year,
    type: a.type,
    totalDays: total,
    used,
    remaining: total - used,
    note: a.note,
  }
}
