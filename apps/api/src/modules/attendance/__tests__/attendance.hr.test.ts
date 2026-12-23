import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { prisma } from '../../../shared/lib/prisma'
import { checkIn } from '../attendance.service'
import {
  setCheckoutTime,
  patchSegment,
  patchBreak,
  markNoShow,
  markLeave,
  clearLeave,
} from '../attendance.hr.service'
import { requireId, requireIds } from '../../../shared/lib/test-cleanup-guard'

let userId: string
let hrId: string

beforeAll(async () => {
  const u = await prisma.user.create({
    data: {
      email: `hr-target-${Date.now()}@test.local`,
      firstName: 'T',
      lastName: 'X',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  userId = u.id
  const hr = await prisma.user.create({
    data: {
      email: `hr-actor-${Date.now()}@test.local`,
      firstName: 'H',
      lastName: 'R',
      role: 'HR',
      passwordHash: 'x',
    },
  })
  hrId = hr.id
})

afterAll(async () => {
  await prisma.activityLog.deleteMany({ where: { userId: requireId(hrId) } })
  await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.user.deleteMany({ where: { id: { in: requireIds(userId, hrId) } } })
  await prisma.$disconnect()
})

beforeEach(async () => {
  await prisma.attendanceRecord.deleteMany({ where: { userId: requireId(userId) } })
  await prisma.activityLog.deleteMany({ where: { userId: requireId(hrId) } })
})

function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

describe('setCheckoutTime', () => {
  it('closes a MISSED_CHECKOUT record and logs the edit', async () => {
    const open = await checkIn(userId, 'OFFICE')
    await prisma.attendanceRecord.update({
      where: { id: open.id },
      data: { status: 'MISSED_CHECKOUT' },
    })
    const newCheckout = new Date(Date.now() + 60_000)
    const after = await setCheckoutTime(hrId, open.id, newCheckout, 'confirmed with user')
    expect(after.status).toBe('CLOSED')
    expect(after.checkedOutAt).not.toBeNull()
    expect(after.note).toBe('confirmed with user')
    const logs = await prisma.activityLog.findMany({ where: { userId: hrId } })
    expect(logs.length).toBe(1)
  })

  it('rejects a checkout time before the check-in time', async () => {
    const open = await checkIn(userId, 'OFFICE')
    const earlier = new Date(new Date(open.checkedInAt!).getTime() - 60_000)
    await expect(setCheckoutTime(hrId, open.id, earlier, null)).rejects.toThrow(
      /INVALID_TIME_RANGE/,
    )
  })

  it('rolls back the audit log when the transaction fails', async () => {
    const open = await checkIn(userId, 'OFFICE')
    const earlier = new Date(new Date(open.checkedInAt!).getTime() - 60_000)
    await expect(setCheckoutTime(hrId, open.id, earlier, null)).rejects.toThrow()
    const logs = await prisma.activityLog.findMany({ where: { userId: hrId } })
    expect(logs.length).toBe(0)
  })
})

describe('patchSegment', () => {
  it('updates location and logs', async () => {
    const rec = await checkIn(userId, 'OFFICE')
    const after = await patchSegment(hrId, rec.id, rec.segments[0].id, { location: 'REMOTE' })
    expect(after.segments[0].location).toBe('REMOTE')
  })

  it('rejects an endedAt that is not after startedAt', async () => {
    const rec = await checkIn(userId, 'OFFICE')
    const start = new Date(rec.segments[0].startedAt)
    const bad = new Date(start.getTime() - 1_000)
    await expect(patchSegment(hrId, rec.id, rec.segments[0].id, { endedAt: bad })).rejects.toThrow(
      /INVALID_TIME_RANGE/,
    )
  })
})

describe('patchBreak', () => {
  it('rejects unknown break id', async () => {
    const rec = await checkIn(userId, 'OFFICE')
    await expect(patchBreak(hrId, rec.id, 'nope', { startedAt: new Date() })).rejects.toThrow()
  })
})

describe('markNoShow', () => {
  it('clears segments + breaks and sets NO_SHOW', async () => {
    const rec = await checkIn(userId, 'OFFICE')
    const after = await markNoShow(hrId, rec.id)
    expect(after.status).toBe('NO_SHOW')
    expect(after.segments).toHaveLength(0)
    expect(after.breaks).toHaveLength(0)
  })

  it('rejects when the record is already CLOSED', async () => {
    const rec = await checkIn(userId, 'OFFICE')
    await prisma.attendanceRecord.update({
      where: { id: rec.id },
      data: { status: 'CLOSED', checkedOutAt: new Date(Date.now() + 60_000) },
    })
    await expect(markNoShow(hrId, rec.id)).rejects.toThrow(/ALREADY_CLOSED/)
    const after = await prisma.attendanceRecord.findUniqueOrThrow({ where: { id: rec.id } })
    expect(after.status).toBe('CLOSED')
    const segs = await prisma.attendanceSegment.findMany({ where: { recordId: rec.id } })
    expect(segs.length).toBeGreaterThan(0)
  })

  it('rejects when the record is already NO_SHOW', async () => {
    const rec = await checkIn(userId, 'OFFICE')
    await markNoShow(hrId, rec.id)
    await expect(markNoShow(hrId, rec.id)).rejects.toThrow(/ALREADY_NO_SHOW/)
  })

  it('refuses to mark an ON_LEAVE record as no-show', async () => {
    const leave = await markLeave(hrId, {
      userId,
      date: today(),
      reason: 'SICK',
      note: null,
    })
    await expect(markNoShow(hrId, leave.id)).rejects.toThrow(/IS_ON_LEAVE/)
  })
})

describe('markLeave', () => {
  it('creates an ON_LEAVE record when none exists for the day', async () => {
    const after = await markLeave(hrId, {
      userId,
      date: today(),
      reason: 'SICK',
      note: 'Flu',
    })
    expect(after.status).toBe('ON_LEAVE')
    expect(after.checkedInAt).toBeNull()
    expect(after.leaveReason).toBe('SICK')
    expect(after.leaveNote).toBe('Flu')
    expect(after.segments).toHaveLength(0)
    expect(after.breaks).toHaveLength(0)
  })

  it('refuses to mark an OPEN record as leave', async () => {
    await checkIn(userId, 'OFFICE')
    await expect(
      markLeave(hrId, { userId, date: today(), reason: 'SICK', note: null }),
    ).rejects.toThrow(/OPEN_DAY/)
  })

  it('replaces a CLOSED record, clearing segments and breaks', async () => {
    const open = await checkIn(userId, 'OFFICE')
    await prisma.attendanceRecord.update({
      where: { id: open.id },
      data: { status: 'CLOSED', checkedOutAt: new Date() },
    })
    const after = await markLeave(hrId, {
      userId,
      date: today(),
      reason: 'ANNUAL',
      note: null,
    })
    expect(after.status).toBe('ON_LEAVE')
    expect(after.checkedInAt).toBeNull()
    expect(after.checkedOutAt).toBeNull()
    expect(after.leaveReason).toBe('ANNUAL')
    expect(after.segments).toHaveLength(0)
    expect(after.breaks).toHaveLength(0)
  })

  it('updates reason/note on an existing ON_LEAVE record', async () => {
    await markLeave(hrId, { userId, date: today(), reason: 'SICK', note: null })
    const after = await markLeave(hrId, {
      userId,
      date: today(),
      reason: 'CASUAL',
      note: 'Family event',
    })
    expect(after.status).toBe('ON_LEAVE')
    expect(after.leaveReason).toBe('CASUAL')
    expect(after.leaveNote).toBe('Family event')
  })

  it('writes an activity log entry on the actor', async () => {
    await markLeave(hrId, { userId, date: today(), reason: 'SICK', note: null })
    const logs = await prisma.activityLog.findMany({ where: { userId: hrId } })
    expect(
      logs.some((l: { description: string }) => l.description === 'Marked attendance as leave'),
    ).toBe(true)
  })
})

describe('clearLeave', () => {
  it('deletes an ON_LEAVE record', async () => {
    const leave = await markLeave(hrId, {
      userId,
      date: today(),
      reason: 'SICK',
      note: null,
    })
    await clearLeave(hrId, leave.id)
    const after = await prisma.attendanceRecord.findUnique({ where: { id: leave.id } })
    expect(after).toBeNull()
  })

  it('refuses to clear a non-leave record', async () => {
    const open = await checkIn(userId, 'OFFICE')
    await expect(clearLeave(hrId, open.id)).rejects.toThrow(/NOT_ON_LEAVE/)
  })
})
