import { beforeEach, describe, expect, it, vi } from 'vitest'
import { importExternalRecording, trustedRecordingUrl } from './external-recording-import'
import {
  initiateMeetingRecordingUpload,
  signMeetingRecordingPart,
  completeMeetingRecordingUpload,
  abortMeetingRecordingUpload,
} from './meetings-recording-upload.service'

vi.mock('./meetings-recording-upload.service', () => ({
  initiateMeetingRecordingUpload: vi.fn(),
  signMeetingRecordingPart: vi.fn(),
  completeMeetingRecordingUpload: vi.fn(),
  abortMeetingRecordingUpload: vi.fn(),
}))

const actor = { userId: 'owner', role: 'OWNER' }
const beforeAttach = vi.fn()
const prepared = vi.fn()

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv('ATTENDEE_RECORDING_ORIGINS', 'https://recordings.example.com')
  vi.mocked(initiateMeetingRecordingUpload).mockResolvedValue({
    uploadId: 'upload',
    storageKey: 'recordings/meeting/import.mp4',
    partSize: 4,
  })
  vi.mocked(signMeetingRecordingPart).mockImplementation(async ({ partNumber }) => ({
    url: `https://upload.example.com/${partNumber}`,
  }))
  vi.mocked(completeMeetingRecordingUpload).mockResolvedValue({ id: 'meeting' } as never)
})

describe('external recording import', () => {
  it.each([
    'https://recordings.example.com.attacker.test/file.mp4',
    'https://user:password@recordings.example.com/file.mp4',
    'http://recordings.example.com/file.mp4',
    'https://recordings.example.com:8443/file.mp4',
  ])('rejects recording URLs outside configured origins', (url) => {
    expect(() => trustedRecordingUrl(url)).toThrow()
  })

  it.each(['video/mp4', 'application/octet-stream', 'binary/octet-stream'])(
    'streams %s recording bytes across multipart boundaries without provider credentials',
    async (contentType) => {
      const uploaded: number[][] = []
      const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        if (String(input).startsWith('https://recordings.')) {
          expect(init?.headers).toBeUndefined()
          expect(init?.redirect).toBe('error')
          return new Response(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9]), {
            headers: { 'content-length': '9', 'content-type': contentType },
          })
        }
        uploaded.push(Array.from(init?.body as Uint8Array))
        return new Response(null, { headers: { etag: 'part-etag' } })
      })
      vi.stubGlobal('fetch', fetchMock)
      const key = await importExternalRecording({
        meetingId: 'meeting',
        url: 'https://recordings.example.com/file.mp4',
        actor,
        prepared,
        beforeAttach,
      })
      expect(key).toBe('recordings/meeting/import.mp4')
      expect(uploaded).toEqual([[1, 2, 3, 4], [5, 6, 7, 8], [9]])
      expect(completeMeetingRecordingUpload).toHaveBeenCalledWith(
        expect.objectContaining({
          fileSize: 9,
          parts: [
            { partNumber: 1, etag: 'part-etag' },
            { partNumber: 2, etag: 'part-etag' },
            { partNumber: 3, etag: 'part-etag' },
          ],
        }),
        actor,
        { onlyIfEmpty: true },
      )
      expect(prepared).toHaveBeenCalledWith('recordings/meeting/import.mp4')
      expect(beforeAttach).toHaveBeenCalled()
    },
  )

  it('aborts multipart uploads after a failed transfer', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(new Uint8Array([1, 2, 3, 4]), {
            headers: { 'content-length': '4', 'content-type': 'video/mp4' },
          }),
        )
        .mockResolvedValueOnce(new Response(null, { status: 500 })),
    )
    await expect(
      importExternalRecording({
        meetingId: 'meeting',
        url: 'https://recordings.example.com/file.mp4',
        actor,
        prepared,
        beforeAttach,
      }),
    ).rejects.toThrow()
    expect(abortMeetingRecordingUpload).toHaveBeenCalled()
    expect(completeMeetingRecordingUpload).not.toHaveBeenCalled()
  })

  it('rejects oversized media before opening an upload', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(null, {
          headers: { 'content-length': String(51 * 1024 ** 3), 'content-type': 'video/mp4' },
        }),
      ),
    )
    await expect(
      importExternalRecording({
        meetingId: 'meeting',
        url: 'https://recordings.example.com/file.mp4',
        actor,
        prepared,
        beforeAttach,
      }),
    ).rejects.toThrow()
    expect(initiateMeetingRecordingUpload).not.toHaveBeenCalled()
  })

  it('does not attach a recording when the meeting changes during transfer', async () => {
    beforeAttach.mockRejectedValue(new Error('Meeting already has a recording'))
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(new Uint8Array([1]), {
            headers: { 'content-length': '1', 'content-type': 'video/mp4' },
          }),
        )
        .mockResolvedValueOnce(new Response(null, { headers: { etag: 'part-etag' } })),
    )
    await expect(
      importExternalRecording({
        meetingId: 'meeting',
        url: 'https://recordings.example.com/file.mp4',
        actor,
        prepared,
        beforeAttach,
      }),
    ).rejects.toThrow()
    expect(completeMeetingRecordingUpload).not.toHaveBeenCalled()
    expect(abortMeetingRecordingUpload).toHaveBeenCalled()
  })
})
