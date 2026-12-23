import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { startQuickRecording } from './quick-recording.service'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    meeting: { create: vi.fn(), findFirst: vi.fn() },
    externalMeetingRecording: { count: vi.fn() },
    $transaction: vi.fn(),
    $executeRaw: vi.fn(),
  },
}))
const input = {
  meetingLink: 'https://meet.google.com/zdd-asoj-vch',
  requestId: '3b35acaa-8afb-48ba-9e08-1e0b18adbf4d',
}
const owner = { userId: 'owner', role: 'OWNER' }
const meeting = {
  id: input.requestId,
  title: 'Google Meet recording',
  platform: 'GOOGLE_MEET',
  meetingLink: input.meetingLink,
  createdById: 'owner',
  deletedAt: null,
  externalRecording: {
    id: 'attempt',
    state: 'requested',
    stopRequested: false,
    error: null,
    updatedAt: new Date(),
    importAttempts: 0,
    botId: null,
  },
}
beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(prisma.$transaction).mockImplementation(async (work: unknown) =>
    (work as (tx: typeof prisma) => Promise<never>)(prisma),
  )
  vi.mocked(prisma.externalMeetingRecording.count).mockResolvedValue(0)
  vi.stubEnv('ATTENDEE_MAX_CONCURRENT_BOTS', '1')
  vi.stubEnv('ATTENDEE_API_URL', 'http://recorder.internal:8000')
  vi.stubEnv('ATTENDEE_API_KEY', 'key')
  vi.stubEnv('ATTENDEE_RECORDING_ORIGINS', 'https://recordings.example.com')
  vi.mocked(prisma.meeting.create).mockResolvedValue(meeting as never)
})
describe('quick recording', () => {
  it('recovers the request using the transaction connection rather than the global soft-delete lookup', async () => {
    const tx = {
      ...prisma,
      meeting: {
        create: vi.fn(),
        findFirst: vi.fn().mockResolvedValue(meeting),
        findUnique: vi.fn().mockRejectedValue(new Error('global connection pool exhausted')),
      },
    }
    vi.mocked(prisma.$transaction).mockImplementation(async (work: unknown) =>
      (work as (tx: unknown) => Promise<unknown>)(tx),
    )
    expect((await startQuickRecording(input, owner)).recording?.id).toBe('attempt')
  })

  it('reports a UUID collision with a hidden deleted meeting as a conflict', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue(null)
    vi.mocked(prisma.meeting.create).mockRejectedValue({ code: 'P2002' })
    await expect(startQuickRecording(input, owner)).rejects.toMatchObject({
      code: 'REQUEST_CONFLICT',
      status: 409,
    })
  })

  it('rejects a new meeting when the recording slot is reserved', async () => {
    vi.mocked(prisma.externalMeetingRecording.count).mockResolvedValue(1)
    await expect(startQuickRecording(input, owner)).rejects.toMatchObject({
      code: 'RECORDER_BUSY',
      status: 409,
    })
    expect(prisma.meeting.create).not.toHaveBeenCalled()
  })

  it('atomically creates the meeting and pending recording attempt', async () => {
    const result = await startQuickRecording(input, owner)
    const data = vi.mocked(prisma.meeting.create).mock.calls[0][0].data
    expect(data).toMatchObject({
      id: input.requestId,
      platform: 'GOOGLE_MEET',
      meetingLink: input.meetingLink,
      createdById: owner.userId,
      meetingType: 'OTHER',
      externalRecording: { create: { meetingUrl: input.meetingLink, requestedById: owner.userId } },
    })
    expect(result.meeting.id).toBe(input.requestId)
    expect(result.recording?.state).toBe('requested')
    expect(result.meeting).not.toHaveProperty('createdById')
  })
  it.each(['BUILDER', 'HR', 'CLIENT'])('denies %s before database access', async (role) => {
    await expect(startQuickRecording(input, { ...owner, role })).rejects.toMatchObject({
      status: 403,
    })
    expect(prisma.meeting.create).not.toHaveBeenCalled()
  })
  it('permits BD users to create their own quick recording', async () => {
    await startQuickRecording(input, { userId: 'bd', role: 'BD' })
    expect(prisma.meeting.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ createdById: 'bd' }),
      }),
    )
  })
  it('does not create a meeting when the recorder is disabled', async () => {
    vi.stubEnv('ATTENDEE_API_KEY', '')
    await expect(startQuickRecording(input, owner)).rejects.toMatchObject({ status: 503 })
    expect(prisma.meeting.create).not.toHaveBeenCalled()
  })
  it('rejects an invalid link before database access', async () => {
    await expect(
      startQuickRecording({ ...input, meetingLink: 'https://evil.com' }, owner),
    ).rejects.toMatchObject({ status: 400 })
    expect(prisma.meeting.create).not.toHaveBeenCalled()
  })
  it('returns the same attempt after a network retry even while busy', async () => {
    vi.mocked(prisma.externalMeetingRecording.count).mockResolvedValue(1)
    vi.mocked(prisma.meeting.create).mockRejectedValue({ code: 'P2002' })
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue(meeting as never)
    expect((await startQuickRecording(input, owner)).recording?.id).toBe('attempt')
  })
  it.each([
    { ...meeting, createdById: 'someone-else' },
    { ...meeting, meetingLink: 'https://meet.google.com/abc-defg-hij' },
    { ...meeting, deletedAt: new Date() },
    { ...meeting, externalRecording: null },
  ])('does not expose or reuse a mismatched request', async (existing) => {
    vi.mocked(prisma.meeting.create).mockRejectedValue({ code: 'P2002' })
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue(existing as never)
    await expect(startQuickRecording(input, owner)).rejects.toMatchObject({ status: 409 })
  })
  it('does not disguise a database failure as a duplicate', async () => {
    const error = new Error('database unavailable')
    vi.mocked(prisma.meeting.create).mockRejectedValue(error)
    await expect(startQuickRecording(input, owner)).rejects.toBe(error)
    expect(prisma.meeting.findFirst).toHaveBeenCalledTimes(1)
  })
})
