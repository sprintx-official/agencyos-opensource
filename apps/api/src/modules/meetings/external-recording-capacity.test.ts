import type { Prisma } from '@prisma/client'
import { beforeEach, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { getRecordingAvailability } from './external-recording-capacity'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: { externalMeetingRecording: { count: vi.fn() } },
}))
beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('ATTENDEE_API_URL', 'http://recorder.internal')
  vi.stubEnv('ATTENDEE_API_KEY', 'key')
  vi.stubEnv('ATTENDEE_RECORDING_ORIGINS', 'https://media.example.com')
  vi.stubEnv('ATTENDEE_MAX_CONCURRENT_BOTS', '1')
})
it.each([
  'requested',
  'joining',
  'waiting_room',
  'joined_not_recording',
  'joined_recording',
  'joined_recording_paused',
  'joined_recording_permission_denied',
  'leaving',
])('reserves capacity while %s', async (state) => {
  vi.mocked(prisma.externalMeetingRecording.count).mockImplementation(
    async (args: Prisma.ExternalMeetingRecordingCountArgs) =>
      args!.where!.state && (args!.where!.state as { in: string[] }).in.includes(state) ? 1 : 0,
  )
  expect(await getRecordingAvailability()).toEqual({
    enabled: true,
    busy: true,
    active: 1,
    limit: 1,
  })
})
it.each(['completed', 'failed', 'importing', 'post_processing'])(
  'releases capacity during %s',
  async (state) => {
    vi.mocked(prisma.externalMeetingRecording.count).mockImplementation(
      async (args: Prisma.ExternalMeetingRecordingCountArgs) =>
        (args!.where!.state as { in: string[] }).in.includes(state) ? 1 : 0,
    )
    expect((await getRecordingAvailability()).busy).toBe(false)
  },
)
it.each(['0', '-1', 'bad', '1.5', '', '9007199254740992'])(
  'fails closed for invalid capacity %s',
  async (value) => {
    vi.stubEnv('ATTENDEE_MAX_CONCURRENT_BOTS', value)
    await expect(getRecordingAvailability()).rejects.toMatchObject({
      code: 'RECORDER_CONFIG',
      status: 503,
    })
  },
)
it('allows spare capacity and reports full capacity at the configured limit', async () => {
  vi.stubEnv('ATTENDEE_MAX_CONCURRENT_BOTS', '2')
  vi.mocked(prisma.externalMeetingRecording.count).mockResolvedValueOnce(1).mockResolvedValueOnce(2)
  expect((await getRecordingAvailability()).busy).toBe(false)
  expect((await getRecordingAvailability()).busy).toBe(true)
})
it('does not query occupancy when recording is disabled', async () => {
  vi.stubEnv('ATTENDEE_API_KEY', '')
  expect(await getRecordingAvailability()).toEqual({
    enabled: false,
    busy: false,
    active: 0,
    limit: 1,
  })
  expect(prisma.externalMeetingRecording.count).not.toHaveBeenCalled()
})
