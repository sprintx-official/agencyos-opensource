import { MEETING_RECORDING_MAX_BYTES } from '@agencyos/validation'
import { ExternalRecordingError } from './external-recording-client'
import type { RecordingActor } from './external-recording.service'
import {
  initiateMeetingRecordingUpload,
  signMeetingRecordingPart,
  completeMeetingRecordingUpload,
  abortMeetingRecordingUpload,
} from './meetings-recording-upload.service'

export function trustedRecordingUrl(value: string) {
  const url = new URL(value)
  const origins = (process.env.ATTENDEE_RECORDING_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
  if (
    !['https:', 'http:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.hash ||
    !origins.includes(url.origin)
  ) {
    throw new ExternalRecordingError('RECORDING_ORIGIN', 'Recording download origin is not trusted')
  }
  return url
}

export async function importExternalRecording(input: {
  meetingId: string
  url: string
  actor: RecordingActor
  prepared: (storageKey: string) => Promise<void>
  beforeAttach: () => Promise<void>
}) {
  const signal = AbortSignal.timeout(30 * 60 * 1000)
  const response = await fetch(trustedRecordingUrl(input.url), { redirect: 'error', signal })
  const fileSize = Number(response.headers.get('content-length'))
  const contentType = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if (
    !response.ok ||
    !response.body ||
    !Number.isSafeInteger(fileSize) ||
    fileSize <= 0 ||
    fileSize > MEETING_RECORDING_MAX_BYTES ||
    !['video/mp4', 'application/octet-stream', 'binary/octet-stream'].includes(contentType ?? '')
  ) {
    await response.body?.cancel()
    throw new ExternalRecordingError(
      'INVALID_RECORDING',
      'Recording must be a non-empty MP4 with a declared size of at most 50 GB',
    )
  }
  const file = { fileName: 'external-meeting.mp4', mimeType: 'video/mp4', fileSize }
  let upload: Awaited<ReturnType<typeof initiateMeetingRecordingUpload>>
  try {
    upload = await initiateMeetingRecordingUpload(input.meetingId, file, input.actor)
  } catch (error) {
    await response.body.cancel()
    throw error
  }
  const identity = {
    meetingId: input.meetingId,
    uploadId: upload.uploadId,
    storageKey: upload.storageKey,
  }
  const reader = response.body.getReader()
  let completed = false
  try {
    await input.prepared(upload.storageKey)
    const parts: Array<{ partNumber: number; etag: string }> = []
    let bytesRead = 0
    let buffer = new Uint8Array(Math.min(upload.partSize, fileSize))
    let filled = 0
    async function sendPart() {
      const partNumber = parts.length + 1
      const { url } = await signMeetingRecordingPart({ ...identity, partNumber }, input.actor)
      const part = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': file.mimeType },
        body: buffer.subarray(0, filled),
        signal,
        redirect: 'error',
      })
      const etag = part.headers.get('etag')
      await part.body?.cancel()
      if (!part.ok || !etag)
        throw new ExternalRecordingError('RECORDING_TRANSFER', 'Recording upload part failed')
      parts.push({ partNumber, etag })
      filled = 0
    }
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      bytesRead += value.byteLength
      if (bytesRead > fileSize)
        throw new ExternalRecordingError(
          'INVALID_RECORDING',
          'Recording exceeded its declared size',
        )
      let offset = 0
      while (offset < value.byteLength) {
        const count = Math.min(buffer.byteLength - filled, value.byteLength - offset)
        buffer.set(value.subarray(offset, offset + count), filled)
        filled += count
        offset += count
        if (filled === buffer.byteLength) {
          await sendPart()
          buffer = new Uint8Array(
            Math.min(
              upload.partSize,
              Math.max(1, fileSize - bytesRead + value.byteLength - offset),
            ),
          )
        }
      }
    }
    if (bytesRead !== fileSize)
      throw new ExternalRecordingError(
        'INVALID_RECORDING',
        'Recording size did not match the download',
      )
    if (filled > 0) await sendPart()
    await input.beforeAttach()
    await completeMeetingRecordingUpload({ ...identity, ...file, parts }, input.actor, {
      onlyIfEmpty: true,
    })
    completed = true
    return upload.storageKey
  } finally {
    await reader.cancel().catch(() => {})
    if (!completed) await abortMeetingRecordingUpload(identity, input.actor).catch(() => {})
  }
}
