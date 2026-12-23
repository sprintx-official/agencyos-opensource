import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import {
  getExternalRecording,
  requestExternalRecording,
  stopExternalRecording,
  retryExternalRecording,
} from './external-recording.service'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    meeting: { findFirst: vi.fn() },
    $transaction: vi.fn(),
    $executeRaw: vi.fn(),
    externalMeetingRecording: {
      findUnique: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
      count: vi.fn(),
    },
  },
}))

const owner = { userId: 'owner-1', role: 'OWNER' }
const row = {
  id: 'attempt-1',
  meetingId: 'meeting-1',
  state: 'joining',
  botId: 'bot_test',
  providerState: 'joining',
  error: null,
  leaseUntil: null,
  recordingStorageKey: null,
  updatedAt: new Date('2026-10-06T10:00:00Z'),
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(prisma.$transaction).mockImplementation(async (work: unknown) =>
    (work as (tx: typeof prisma) => Promise<never>)(prisma),
  )
  vi.mocked(prisma.externalMeetingRecording.count).mockResolvedValue(0)
  vi.stubEnv('ATTENDEE_MAX_CONCURRENT_BOTS', '1')
  vi.stubEnv('ATTENDEE_API_URL', 'http://recorder.internal:8000')
  vi.stubEnv('ATTENDEE_API_KEY', 'key')
  vi.stubEnv('ATTENDEE_RECORDING_ORIGINS', 'https://recordings.example.com')
  vi.mocked(prisma.meeting.findFirst).mockResolvedValue({
    id: 'meeting-1',
    platform: 'ZOOM',
    meetingLink: 'https://zoom.us/j/123456789',
    recordingStorageKey: null,
  } as never)
  vi.mocked(prisma.externalMeetingRecording.findUnique).mockResolvedValue(null)
  vi.mocked(prisma.externalMeetingRecording.create).mockResolvedValue({
    ...row,
    state: 'requested',
  } as never)
})

describe('external recording access and lifecycle', () => {
  it('rejects a new meeting when the recording slot is reserved', async () => {
    vi.mocked(prisma.externalMeetingRecording.count).mockResolvedValue(1)
    await expect(requestExternalRecording('meeting-1', owner)).rejects.toMatchObject({
      code: 'RECORDER_BUSY',
      status: 409,
    })
    expect(prisma.externalMeetingRecording.create).not.toHaveBeenCalled()
  })

  it('denies start for builders before accessing the meeting', async () => {
    await expect(
      requestExternalRecording('meeting-1', { userId: 'builder', role: 'BUILDER' }),
    ).rejects.toMatchObject({ status: 403 })
    expect(prisma.meeting.findFirst).not.toHaveBeenCalled()
    expect(prisma.externalMeetingRecording.create).not.toHaveBeenCalled()
  })

  it('scopes BD control to meetings they created', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue(null)
    await expect(
      requestExternalRecording('meeting-1', { userId: 'bd', role: 'BD' }),
    ).rejects.toMatchObject({ status: 404 })
    expect(prisma.meeting.findFirst).toHaveBeenCalledWith({
      where: { id: 'meeting-1', deletedAt: null, createdById: 'bd' },
    })
  })

  it('returns an active attempt instead of dispatching a duplicate while busy', async () => {
    vi.mocked(prisma.externalMeetingRecording.count).mockResolvedValue(1)
    vi.mocked(prisma.externalMeetingRecording.findUnique).mockResolvedValue(row as never)
    const result = await requestExternalRecording('meeting-1', owner)
    expect(result.recording?.id).toBe('attempt-1')
    expect(prisma.externalMeetingRecording.create).not.toHaveBeenCalled()
  })

  it('does not replace existing recordings', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue({
      recordingStorageKey: 'manual.mp4',
    } as never)
    await expect(requestExternalRecording('meeting-1', owner)).rejects.toMatchObject({
      status: 409,
    })
    expect(prisma.externalMeetingRecording.create).not.toHaveBeenCalled()
  })

  it('refuses dispatch when the service is disabled', async () => {
    vi.stubEnv('ATTENDEE_API_KEY', '')
    await expect(requestExternalRecording('meeting-1', owner)).rejects.toMatchObject({
      status: 503,
    })
    expect(prisma.externalMeetingRecording.create).not.toHaveBeenCalled()
  })

  it('persists a stop request without launching another bot', async () => {
    vi.mocked(prisma.externalMeetingRecording.findUnique).mockResolvedValue(row as never)
    await stopExternalRecording('meeting-1', owner)
    expect(prisma.externalMeetingRecording.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { stopRequested: true } }),
    )
    expect(prisma.externalMeetingRecording.create).not.toHaveBeenCalled()
  })

  it('retries a completed provider recording without rejoining', async () => {
    vi.mocked(prisma.externalMeetingRecording.findUnique).mockResolvedValue({
      ...row,
      state: 'failed',
      providerState: 'ended',
      importAttempts: 3,
    } as never)
    await retryExternalRecording('meeting-1', owner)
    expect(prisma.externalMeetingRecording.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { state: 'post_processing', error: null, importAttempts: 0 },
      }),
    )
    expect(prisma.externalMeetingRecording.create).not.toHaveBeenCalled()
  })

  it('checks read access before revealing recorder state', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue(null)
    await expect(
      getExternalRecording('meeting-1', { userId: 'unrelated', role: 'BUILDER' }),
    ).rejects.toMatchObject({ status: 404 })
    expect(prisma.externalMeetingRecording.findUnique).not.toHaveBeenCalled()
  })
})
