// @vitest-environment jsdom

import { describe, expect, it, vi } from 'vitest'
import {
  uploadMeetingRecording,
  type MeetingRecordingUploadDependencies,
} from './meeting-recording-upload'

function recordingFile(size: number): File {
  return {
    name: 'meeting.mp4',
    type: 'video/mp4',
    size,
    slice: (start?: number, end?: number) =>
      new Blob([new Uint8Array((end ?? size) - (start ?? 0))], { type: 'video/mp4' }),
  } as File
}

function dependencies(
  overrides: Partial<MeetingRecordingUploadDependencies> = {},
): MeetingRecordingUploadDependencies {
  return {
    initiate: vi.fn().mockResolvedValue({
      uploadId: 'upload-1',
      storageKey: 'recordings/meeting-1/recording.mp4',
      partSize: 64,
    }),
    signPart: vi.fn(({ partNumber }) =>
      Promise.resolve({ url: `https://r2.test/part-${partNumber}` }),
    ),
    putPart: vi.fn(async ({ partNumber, blob, onProgress }) => {
      onProgress(blob.size)
      return `"etag-${partNumber}"`
    }),
    complete: vi.fn().mockResolvedValue({ id: 'meeting-1' }),
    abort: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  }
}

describe('uploadMeetingRecording', () => {
  it('uploads at most three parts concurrently and completes them in order', async () => {
    let active = 0
    let maxActive = 0
    const deps = dependencies({
      putPart: vi.fn(async ({ partNumber, blob, onProgress }) => {
        active += 1
        maxActive = Math.max(maxActive, active)
        await new Promise((resolve) => setTimeout(resolve, 5 - partNumber))
        onProgress(blob.size)
        active -= 1
        return `"etag-${partNumber}"`
      }),
    })
    const progress: number[] = []

    await uploadMeetingRecording({
      meetingId: 'meeting-1',
      file: recordingFile(256),
      onProgress: (percent) => progress.push(percent),
      dependencies: deps,
    })

    expect(maxActive).toBe(3)
    expect(deps.complete).toHaveBeenCalledWith({
      meetingId: 'meeting-1',
      uploadId: 'upload-1',
      storageKey: 'recordings/meeting-1/recording.mp4',
      fileName: 'meeting.mp4',
      mimeType: 'video/mp4',
      fileSize: 256,
      parts: [
        { partNumber: 1, etag: '"etag-1"' },
        { partNumber: 2, etag: '"etag-2"' },
        { partNumber: 3, etag: '"etag-3"' },
        { partNumber: 4, etag: '"etag-4"' },
      ],
    })
    expect(progress.at(-1)).toBe(100)
  })

  it('requests a fresh signed URL for each retry attempt', async () => {
    let attempts = 0
    const deps = dependencies({
      putPart: vi.fn(async ({ partNumber }) => {
        attempts += 1
        if (attempts < 3) throw new Error('temporary R2 failure')
        return `"etag-${partNumber}"`
      }),
    })

    await uploadMeetingRecording({
      meetingId: 'meeting-1',
      file: recordingFile(32),
      dependencies: deps,
    })

    expect(deps.signPart).toHaveBeenCalledTimes(3)
    expect(deps.putPart).toHaveBeenCalledTimes(3)
    expect(deps.abort).not.toHaveBeenCalled()
  })

  it('aborts the multipart upload after the final failed attempt', async () => {
    const deps = dependencies({
      putPart: vi.fn().mockRejectedValue(new Error('R2 unavailable')),
    })

    await expect(
      uploadMeetingRecording({
        meetingId: 'meeting-1',
        file: recordingFile(32),
        dependencies: deps,
      }),
    ).rejects.toThrow('R2 unavailable')

    expect(deps.putPart).toHaveBeenCalledTimes(3)
    expect(deps.complete).not.toHaveBeenCalled()
    expect(deps.abort).toHaveBeenCalledWith({
      meetingId: 'meeting-1',
      uploadId: 'upload-1',
      storageKey: 'recordings/meeting-1/recording.mp4',
    })
  })
})
