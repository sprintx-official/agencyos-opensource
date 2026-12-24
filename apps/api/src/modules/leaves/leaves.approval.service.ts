import { leaveChanges, recordLeaveChange } from './leave-history'
import { Prisma } from '@prisma/client'
import { effectiveRole } from '../../shared/access/access-state'
import { prisma } from '../../shared/lib/prisma'
import type { AttendanceLeaveReason, LeaveRequestDTO } from '@agencyos/types'
import {
  anniversaryAllocations,
  lockAnniversaryAllocations,
  periodForLeave,
} from './leave-anniversary-allocation'
import { anniversaryLeaveEnabled, assertLeaveTypeEnabled } from './leave-rules'
import { LeaveError, getBalance } from './leaves.service'
import { leaveRequestInclude, toRequestDTO } from './leaves.dto'

const dateKey = (value: Date) => value.toISOString().slice(0, 10)

function eachDateInclusive(start: Date, end: Date): Date[] {
  const dates: Date[] = []
  let d = new Date(start)
  while (d <= end) {
    dates.push(new Date(d))
    d = new Date(d.getTime() + 86_400_000)
  }
  return dates
}

async function assertCanFinalize(actorId: string, requesterId: string): Promise<void> {
  const actor = await prisma.user.findUnique({
    where: { id: actorId },
    select: { role: true },
  })
  if (!actor) throw new LeaveError('NOT_FOUND', 'Approver not found')
  if (actorId === requesterId) {
    throw new LeaveError('FORBIDDEN', 'You cannot decide on your own request')
  }
  const role = effectiveRole(actorId, actor.role, 'leave')
  if (role === 'HR' || role === 'OWNER') return
  throw new LeaveError('FORBIDDEN', 'You cannot decide on this request')
}

function assertCanEndorse(
  req: { managerUserId: string | null; managerApprovedAt: Date | null },
  actorId: string,
): void {
  if (!req.managerUserId) {
    throw new LeaveError('NO_MANAGER', 'This request has no manager to endorse it')
  }
  if (req.managerUserId !== actorId) {
    throw new LeaveError('FORBIDDEN', 'You cannot endorse this request')
  }
  if (req.managerApprovedAt) {
    throw new LeaveError('ALREADY_ENDORSED', 'This request is already endorsed')
  }
}

// A manager rejection is not a decided request: HR can still override it to APPROVED.
function isManagerRejected(req: {
  status: string
  approverId: string | null
  managerApprovedAt: Date | null
}): boolean {
  return req.status === 'REJECTED' && req.managerApprovedAt !== null && req.approverId === null
}

export async function approveRequest(
  approverId: string,
  requestId: string,
  decisionType?: AttendanceLeaveReason,
): Promise<LeaveRequestDTO> {
  const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    let req = await tx.leaveRequest.findUnique({ where: { id: requestId } })
    if (req && anniversaryLeaveEnabled(req.startDate)) {
      await lockAnniversaryAllocations(tx, req.userId)
      req = await tx.leaveRequest.findUnique({ where: { id: requestId } })
    }
    if (!req) throw new LeaveError('NOT_FOUND', 'Request not found')
    if (req.status !== 'PENDING' && !isManagerRejected(req)) {
      throw new LeaveError('NOT_PENDING', 'Only PENDING requests can be approved')
    }
    await assertCanFinalize(approverId, req.userId)

    const overlap = await tx.leaveRequest.findFirst({
      where: {
        userId: req.userId,
        status: 'APPROVED',
        id: { not: requestId },
        startDate: { lte: req.endDate },
        endDate: { gte: req.startDate },
      },
      select: { id: true },
    })
    if (overlap) {
      throw new LeaveError('OVERLAP', 'This request overlaps an already-approved leave')
    }

    const finalType: AttendanceLeaveReason | null = decisionType ?? req.type
    let isUnpaid = req.isUnpaid

    if (req.kind !== 'SHORT') {
      if (finalType === null) {
        throw new LeaveError('TYPE_REQUIRED', 'This request requires a leave type at approval')
      }
      // A type accepted when the person applied stays approvable.
      if (finalType !== req.type) assertLeaveTypeEnabled(finalType, req.startDate)
      const period = anniversaryLeaveEnabled(req.startDate)
        ? await periodForLeave(tx, req.userId, req.startDate, req.endDate)
        : undefined
      const buckets = period
        ? await anniversaryAllocations(tx, req.userId, period)
        : (await getBalance(req.userId, req.startDate.getUTCFullYear())).buckets
      const bucket = buckets.find((b) => b.type === finalType)
      isUnpaid = (bucket?.remaining ?? 0) < Number(req.totalDays)
    }

    const updated = await tx.leaveRequest.update({
      where: { id: requestId },
      data: {
        status: 'APPROVED',
        approverId,
        decidedAt: new Date(),
        type: finalType,
        isUnpaid,
      },
    })

    await recordLeaveChange(tx, approverId, req, updated, 'HR approved leave')

    const dates = eachDateInclusive(req.startDate, req.endDate)
    await tx.attendanceRecord.updateMany({
      where: { userId: req.userId, date: { in: dates }, leaveRequestId: null },
      data: {
        leaveRequestId: requestId,
        ...(req.kind === 'HALF_DAY' ? { leaveReason: finalType, leaveNote: req.reason } : {}),
      },
    })
    if (req.kind !== 'SHORT') {
      const existing = await tx.attendanceRecord.findMany({
        where: { userId: req.userId, date: { in: dates } },
        select: { date: true },
      })
      const covered = new Set(existing.map((rec: { date: Date }) => dateKey(rec.date)))
      const missing = dates.filter((date) => !covered.has(dateKey(date)))
      if (missing.length > 0) {
        await tx.attendanceRecord.createMany({
          data: missing.map((date) => ({
            userId: req.userId,
            date,
            status: 'ON_LEAVE' as const,
            leaveReason: finalType,
            leaveNote: req.reason,
            leaveRequestId: requestId,
          })),
        })
      }
    }

    return tx.leaveRequest.findUniqueOrThrow({
      where: { id: requestId },
      include: leaveRequestInclude,
    })
  })
  return toRequestDTO(result)
}

export async function rejectRequest(
  approverId: string,
  requestId: string,
  decisionNote: string,
): Promise<LeaveRequestDTO> {
  const after = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const req = await tx.leaveRequest.findUnique({ where: { id: requestId } })
    if (!req) throw new LeaveError('NOT_FOUND', 'Request not found')
    if (req.status !== 'PENDING') {
      throw new LeaveError('NOT_PENDING', 'Only PENDING requests can be rejected')
    }
    await assertCanFinalize(approverId, req.userId)
    const after = await tx.leaveRequest.update({
      where: { id: requestId },
      data: {
        status: 'REJECTED',
        approverId,
        decidedAt: new Date(),
        decisionNote,
      },
      include: leaveRequestInclude,
    })
    await recordLeaveChange(tx, approverId, req, after, 'HR rejected leave')
    return after
  })
  return toRequestDTO(after)
}

export async function managerApproveRequest(
  actorId: string,
  requestId: string,
): Promise<LeaveRequestDTO> {
  const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const req = await tx.leaveRequest.findUnique({ where: { id: requestId } })
    if (!req) throw new LeaveError('NOT_FOUND', 'Request not found')
    if (req.status !== 'PENDING') {
      throw new LeaveError('NOT_PENDING', 'Only PENDING requests can be endorsed')
    }
    assertCanEndorse(req, actorId)

    const after = await tx.leaveRequest.update({
      where: { id: requestId },
      data: { managerApprovedById: actorId, managerApprovedAt: new Date() },
      include: leaveRequestInclude,
    })
    await recordLeaveChange(tx, actorId, req, after, 'Manager approved leave')
    return after
  })
  return toRequestDTO(result)
}

export async function managerRejectRequest(
  actorId: string,
  requestId: string,
  decisionNote: string,
): Promise<LeaveRequestDTO> {
  const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const req = await tx.leaveRequest.findUnique({ where: { id: requestId } })
    if (!req) throw new LeaveError('NOT_FOUND', 'Request not found')
    if (req.status !== 'PENDING') {
      throw new LeaveError('NOT_PENDING', 'Only PENDING requests can be rejected')
    }
    assertCanEndorse(req, actorId)

    const after = await tx.leaveRequest.update({
      where: { id: requestId },
      data: {
        status: 'REJECTED',
        managerApprovedById: actorId,
        managerApprovedAt: new Date(),
        managerDecisionNote: decisionNote,
      },
      include: leaveRequestInclude,
    })
    await recordLeaveChange(tx, actorId, req, after, 'Manager rejected leave')
    return after
  })
  return toRequestDTO(result)
}

interface UnwindTarget {
  id: string
  userId: string
  startDate: Date
  endDate: Date
}

type UnwindRecord = { id: string; status: string; checkedInAt: Date | null }

// Days with logged work keep their attendance and only lose the link to the leave.
async function unwindAttendance(tx: Prisma.TransactionClient, req: UnwindTarget): Promise<void> {
  const dates = eachDateInclusive(req.startDate, req.endDate)
  const records = await tx.attendanceRecord.findMany({
    where: {
      userId: req.userId,
      date: { in: dates },
      OR: [{ leaveRequestId: req.id }, { leaveRequestId: null }],
    },
    select: { id: true, status: true, checkedInAt: true },
  })
  const isAutoCreated = (rec: UnwindRecord) => rec.status === 'ON_LEAVE' && !rec.checkedInAt
  const worked = records.filter((rec: UnwindRecord) => !isAutoCreated(rec))
  const autoCreated = records.filter(isAutoCreated)
  if (autoCreated.length > 0) {
    await tx.attendanceRecord.deleteMany({
      where: { id: { in: autoCreated.map((rec: UnwindRecord) => rec.id) } },
    })
  }
  if (worked.length > 0) {
    await tx.attendanceRecord.updateMany({
      where: { id: { in: worked.map((rec: UnwindRecord) => rec.id) } },
      data: { leaveReason: null, leaveNote: null, leaveRequestId: null },
    })
  }
}

export async function revokeApproved(
  approverId: string,
  requestId: string,
): Promise<LeaveRequestDTO> {
  const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const req = await tx.leaveRequest.findUnique({ where: { id: requestId } })
    if (!req) throw new LeaveError('NOT_FOUND', 'Request not found')
    if (req.status !== 'APPROVED') {
      throw new LeaveError('NOT_APPROVED', 'Only APPROVED requests can be revoked')
    }

    await unwindAttendance(tx, req)

    const after = await tx.leaveRequest.update({
      where: { id: requestId },
      data: {
        status: 'PENDING',
        approverId: null,
        decidedAt: null,
        decisionNote: null,
        managerApprovedById: null,
        managerApprovedAt: null,
        managerDecisionNote: null,
      },
    })

    await recordLeaveChange(tx, approverId, req, after, 'Revoked leave approval')
    return tx.leaveRequest.findUniqueOrThrow({
      where: { id: requestId },
      include: leaveRequestInclude,
    })
  })

  return toRequestDTO(result)
}

export async function cancelDecidedRequest(
  actorId: string,
  requestId: string,
): Promise<LeaveRequestDTO> {
  const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const req = await tx.leaveRequest.findUnique({ where: { id: requestId } })
    if (!req) throw new LeaveError('NOT_FOUND', 'Request not found')
    if (req.status !== 'APPROVED' && req.status !== 'REJECTED') {
      throw new LeaveError(
        'NOT_DECIDED',
        'Only approved or rejected requests can be cancelled here',
      )
    }

    if (req.status === 'APPROVED') {
      await unwindAttendance(tx, req)
    }

    await tx.leaveRequest.update({
      where: { id: requestId },
      data: { status: 'CANCELLED' },
    })

    await tx.activityLog.create({
      data: {
        userId: actorId,
        action: 'DELETED',
        entityType: 'USER',
        entityId: req.userId,
        description: 'Cancelled a decided leave request',
        metadata: {
          kind: 'leave',
          requestId: req.id,
          leaveKind: req.kind,
          previousStatus: req.status,
          changes: leaveChanges(req, { ...req, status: 'CANCELLED' }),
        },
      },
    })

    return tx.leaveRequest.findUniqueOrThrow({
      where: { id: requestId },
      include: leaveRequestInclude,
    })
  })

  return toRequestDTO(result)
}

export async function deleteCancelledRequest(actorId: string, requestId: string): Promise<void> {
  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const req = await tx.leaveRequest.findUnique({ where: { id: requestId } })
    if (!req) throw new LeaveError('NOT_FOUND', 'Request not found')
    if (req.status !== 'CANCELLED') {
      throw new LeaveError('NOT_CANCELLED', 'Only cancelled requests can be deleted')
    }

    await tx.activityLog.create({
      data: {
        userId: actorId,
        action: 'DELETED',
        entityType: 'USER',
        entityId: req.userId,
        description: 'Deleted a cancelled leave request',
        metadata: {
          kind: 'leave',
          requestId: req.id,
          leaveKind: req.kind,
          startDate: req.startDate.toISOString().slice(0, 10),
          endDate: req.endDate.toISOString().slice(0, 10),
        },
      },
    })

    // attendanceRecord.leaveRequestId is onDelete: SetNull, so worked days survive.
    await tx.leaveRequest.delete({ where: { id: requestId } })
  })
}
