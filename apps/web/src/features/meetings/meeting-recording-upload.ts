import { api } from '@/shared/lib/api'
import {
  putPartXhr,
  runMultipartUpload,
  type PutPartInput,
} from '@/features/conversations/lib/multipart-upload'
import { normalizeMeetingRecordingMimeType } from './meeting-recording-mime'

type UploadIdentity = {
  meetingId: string
  uploadId: string
  storageKey: string
}

type UploadPartInput = UploadIdentity & {
  partNumber: number
}

type CompleteUploadInput = UploadIdentity & {
  fileName: string
  mimeType: string
  fileSize: number
  parts: Array<{ partNumber: number; etag: string }>
}

export interface MeetingRecordingUploadDependencies {
  initiate(input: {
    meetingId: string
    fileName: string
    mimeType: string
    fileSize: number
  }): Promise<{ uploadId: string; storageKey: string; partSize: number }>
  signPart(input: UploadPartInput): Promise<{ url: string }>
  putPart(input: PutPartInput): Promise<string>
  complete(input: CompleteUploadInput): Promise<unknown>
  abort(input: UploadIdentity): Promise<void>
}

const apiDependencies: MeetingRecordingUploadDependencies = {
  async initiate(input) {
    const response = await api.post(`/meetings/${input.meetingId}/recording/uploads`, {
      fileName: input.fileName,
      mimeType: input.mimeType,
      fileSize: input.fileSize,
    })
    return response.data.data
  },
  async signPart(input) {
    const response = await api.post(`/meetings/${input.meetingId}/recording/uploads/part-url`, {
      uploadId: input.uploadId,
      storageKey: input.storageKey,
      partNumber: input.partNumber,
    })
    return response.data.data
  },
  putPart: putPartXhr,
  async complete(input) {
    const response = await api.post(`/meetings/${input.meetingId}/recording/uploads/complete`, {
      uploadId: input.uploadId,
      storageKey: input.storageKey,
      fileName: input.fileName,
      mimeType: input.mimeType,
      fileSize: input.fileSize,
      parts: input.parts,
    })
    return response.data.data
  },
  async abort(input) {
    await api.post(`/meetings/${input.meetingId}/recording/uploads/abort`, {
      uploadId: input.uploadId,
      storageKey: input.storageKey,
    })
  },
}

export function uploadMeetingRecording({
  meetingId,
  file,
  onProgress,
  dependencies = apiDependencies,
}: {
  meetingId: string
  file: File
  onProgress?: (percent: number) => void
  dependencies?: MeetingRecordingUploadDependencies
}) {
  const mimeType = normalizeMeetingRecordingMimeType(file.type)
  const withMeeting = (identity: { uploadId: string; storageKey: string }) => ({
    meetingId,
    ...identity,
  })

  return runMultipartUpload(
    file,
    {
      initiate: () =>
        dependencies.initiate({ meetingId, fileName: file.name, mimeType, fileSize: file.size }),
      signPart: (identity, partNumber) =>
        dependencies.signPart({ ...withMeeting(identity), partNumber }),
      putPart: dependencies.putPart,
      complete: (identity, parts) =>
        dependencies.complete({
          ...withMeeting(identity),
          fileName: file.name,
          mimeType,
          fileSize: file.size,
          parts,
        }),
      abort: (identity) => dependencies.abort(withMeeting(identity)),
    },
    onProgress,
  )
}
