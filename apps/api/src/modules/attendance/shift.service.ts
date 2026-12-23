import { prisma } from '../../shared/lib/prisma'
import { companyParts, currentPolicy, policyOn } from '../../shared/lib/policy'
import type { CreateShiftInput, UpdateShiftInput } from '@agencyos/validation'

interface ShiftWindow {
  startTime: string // "HH:mm"
  endTime: string
  graceMinutes: number | null // null follows the company rule
  workingDays: number[] // ISO weekday 1..7
}

interface ShortWindow {
  start: string // "HH:mm"
  end: string
}

interface ComputeLateInput {
  shift: ShiftWindow | null
  checkInAt: Date
  shortLeaveWindows?: ShortWindow[]
}

interface ComputeLateSnapshot {
  expectedStart: string
  expectedEnd: string
  graceMinutesApplied: number
}

interface ComputeLateResult {
  isLate: boolean
  lateMinutes: number
  snapshot: ComputeLateSnapshot | null
}

function parseHHMM(value: string): { hours: number; minutes: number } {
  const [h, m] = value.split(':').map(Number)
  return { hours: h, minutes: m }
}

function minutesFromHHMM(value: string): number {
  const { hours, minutes } = parseHHMM(value)
  return hours * 60 + minutes
}

export function computeLate({
  shift,
  checkInAt,
  shortLeaveWindows = [],
}: ComputeLateInput): ComputeLateResult {
  if (!shift) return { isLate: false, lateMinutes: 0, snapshot: null }

  const { date, isoWeekday, minutes: minutesSinceMidnight } = companyParts(checkInAt)
  const graceMinutes = shift.graceMinutes ?? policyOn(date).defaultGraceMinutes
  if (!shift.workingDays.includes(isoWeekday)) {
    return { isLate: false, lateMinutes: 0, snapshot: null }
  }

  const startMinutes = minutesFromHHMM(shift.startTime)
  const exceedsGrace = minutesSinceMidnight > startMinutes + graceMinutes
  let lateMinutes = exceedsGrace ? minutesSinceMidnight - startMinutes : 0

  if (lateMinutes > 0) {
    for (const w of shortLeaveWindows) {
      const ws = minutesFromHHMM(w.start)
      const we = minutesFromHHMM(w.end)
      if (minutesSinceMidnight >= ws && minutesSinceMidnight <= we) {
        lateMinutes = 0
        break
      }
    }
  }

  return {
    isLate: lateMinutes > 0,
    lateMinutes,
    snapshot: {
      expectedStart: shift.startTime,
      expectedEnd: shift.endTime,
      graceMinutesApplied: graceMinutes,
    },
  }
}

export async function listActiveShifts() {
  return prisma.shift.findMany({
    where: { isActive: true },
    orderBy: { startTime: 'asc' },
  })
}

export async function listAllShiftsWithCounts() {
  const rows = await prisma.shift.findMany({
    orderBy: [{ isActive: 'desc' }, { startTime: 'asc' }],
    include: {
      _count: {
        select: {
          users: { where: { role: { not: 'CLIENT' } } },
        },
      },
    },
  })
  return rows.map((row: (typeof rows)[number]) => {
    const { _count, ...rest } = row
    return {
      ...rest,
      assignedUserCount: _count.users,
    }
  })
}

export async function createShift(input: CreateShiftInput) {
  return prisma.shift.create({
    data: { ...input, workingDays: input.workingDays ?? currentPolicy().workingDays },
  })
}

export async function updateShift(id: string, input: UpdateShiftInput) {
  const existing = await prisma.shift.findUniqueOrThrow({ where: { id } })
  const startTime = input.startTime ?? existing.startTime
  const endTime = input.endTime ?? existing.endTime
  if (endTime <= startTime) {
    const err: Error & { status?: number } = new Error('endTime must be after startTime')
    err.status = 400
    throw err
  }
  return prisma.shift.update({ where: { id }, data: input })
}

export async function deleteShift(id: string) {
  const count = await prisma.user.count({ where: { shiftId: id } })
  if (count > 0) {
    const err: Error & { status?: number } = new Error(
      `Cannot delete shift: ${count} user(s) still assigned`,
    )
    err.status = 409
    throw err
  }
  await prisma.shift.delete({ where: { id } })
}
