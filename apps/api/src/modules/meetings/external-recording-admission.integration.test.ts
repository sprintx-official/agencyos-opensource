import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { PrismaClient } from '@prisma/client'
import type { startQuickRecording as StartQuick } from './quick-recording.service'
import type { requestExternalRecording as StartExisting } from './external-recording.service'
import type { getRecordingAvailability as Availability } from './external-recording-capacity'

const databaseUrl = process.env.RECORDER_ADMISSION_TEST_DB_URL
describe.skipIf(!databaseUrl)('recording admission on isolated local PostgreSQL', () => {
  let db: PrismaClient
  let startQuick: typeof StartQuick
  let startExisting: typeof StartExisting
  let availability: typeof Availability
  const userId = randomUUID()
  const existingId = randomUUID()
  const quickId = randomUUID()
  const secondQuickId = randomUUID()
  const ids = [existingId, quickId, secondQuickId]
  const link = 'https://meet.google.com/abc-defg-hij'
  const actor = { userId, role: 'OWNER' }

  beforeAll(async () => {
    const url = new URL(databaseUrl!)
    if (url.hostname !== '127.0.0.1' || url.pathname !== '/agencyos_local_dev') {
      throw new Error('Admission integration tests require isolated localhost development database')
    }
    vi.stubEnv('DATABASE_URL', databaseUrl!)
    vi.stubEnv('ATTENDEE_API_URL', 'http://127.0.0.1:58000')
    vi.stubEnv('ATTENDEE_API_KEY', 'integration-test-no-provider-dispatch')
    vi.stubEnv('ATTENDEE_RECORDING_ORIGINS', 'http://localhost:9000')
    vi.stubEnv('ATTENDEE_MAX_CONCURRENT_BOTS', '1')
    db = (await import('../../shared/lib/prisma')).prismaHard
    startQuick = (await import('./quick-recording.service')).startQuickRecording
    startExisting = (await import('./external-recording.service')).requestExternalRecording
    availability = (await import('./external-recording-capacity')).getRecordingAvailability
    expect((await availability()).active).toBe(0)
    await db.user.create({
      data: {
        id: userId,
        email: `${userId}@admission.test.invalid`,
        passwordHash: 'unusable-test-hash',
        firstName: 'Admission',
        lastName: 'Test',
        role: 'OWNER',
      },
    })
    await db.meeting.create({
      data: {
        id: existingId,
        title: 'Admission test',
        platform: 'GOOGLE_MEET',
        meetingLink: link,
        meetingType: 'OTHER',
        createdById: userId,
        startTime: new Date(),
        endTime: new Date(Date.now() + 60000),
      },
    })
  })
  afterAll(async () => {
    if (!db) return
    await db.meeting.deleteMany({
      where: { id: { in: ids }, createdById: userId },
    })
    await db.user.deleteMany({ where: { id: userId } })
    await db.$disconnect()
  })
  it('admits only one simultaneous quick/existing start, preserves retry and releases capacity', async () => {
    const results = await Promise.allSettled([
      startQuick({ requestId: quickId, meetingLink: link }, actor),
      startExisting(existingId, actor),
    ])
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    const rejected = results.find((result) => result.status === 'rejected') as PromiseRejectedResult
    expect(rejected.reason).toMatchObject({ code: 'RECORDER_BUSY', status: 409 })
    expect(await availability()).toMatchObject({ busy: true, active: 1 })
    if (results[0].status === 'fulfilled') {
      const retry = await startQuick({ requestId: quickId, meetingLink: link }, actor)
      expect(retry.recording?.id).toBe(results[0].value.recording?.id)
    } else {
      const retry = await startExisting(existingId, actor)
      expect(retry.recording?.id).toBe(
        (results[1] as PromiseFulfilledResult<typeof retry>).value.recording?.id,
      )
      expect(await db.meeting.findUnique({ where: { id: quickId } })).toBeNull()
    }
    await db.externalMeetingRecording.updateMany({
      where: { requestedById: userId },
      data: { state: 'post_processing' },
    })
    expect((await availability()).busy).toBe(false)
    const next = await startQuick({ requestId: secondQuickId, meetingLink: link }, actor)
    expect(next.recording?.state).toBe('requested')
    expect((await availability()).active).toBe(1)
  })
  it('handles twenty concurrent starts without exhausting transaction connections', async () => {
    await db.externalMeetingRecording.updateMany({
      where: { requestedById: userId },
      data: { state: 'completed' },
    })
    let release!: () => void
    let locked!: () => void
    const ready = new Promise<void>((resolve) => {
      locked = resolve
    })
    const blocker = db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(731804262)`
      locked()
      await new Promise<void>((resolve) => {
        release = resolve
      })
    })
    await ready
    const requests = Array.from({ length: 20 }, () => {
      const requestId = randomUUID()
      ids.push(requestId)
      return startQuick({ requestId, meetingLink: link }, actor)
    })
    const pending = Promise.allSettled(requests)
    await new Promise((resolve) => setTimeout(resolve, 100))
    release()
    await blocker
    const results = await pending
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    const rejected = results.filter(
      (result) => result.status === 'rejected',
    ) as PromiseRejectedResult[]
    expect(rejected).toHaveLength(19)
    for (const result of rejected)
      expect(result.reason).toMatchObject({ code: 'RECORDER_BUSY', status: 409 })
    expect((await availability()).active).toBe(1)
  }, 15000)
})
