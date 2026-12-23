import { LARGE_UPLOAD_MAX_BYTES } from '@agencyos/validation'
import { api } from '@/shared/lib/api'
import { putPartXhr, runMultipartUpload, type PutPartInput } from './lib/multipart-upload'

type UploadIdentity = {
  messageId: string
  uploadId: string
  storageKey: string
}

type UploadPart = {
  partNumber: number
  etag: string
}

type PartRequest = UploadIdentity & {
  partNumber: number
}

type CompleteRequest = UploadIdentity & {
  fileName: string
  mimeType: string
  fileSize: number
  parts: UploadPart[]
}

export interface ImportAttachmentUploadDependencies {
  initiate(input: {
    messageId: string
    fileName: string
    mimeType: string
    fileSize: number
  }): Promise<{ uploadId: string; storageKey: string; partSize: number }>
  signPart(input: PartRequest): Promise<{ url: string }>
  putPart(input: PutPartInput): Promise<string>
  complete(input: CompleteRequest): Promise<void>
  abort(input: UploadIdentity): Promise<void>
}

const defaultDependencies: ImportAttachmentUploadDependencies = {
  async initiate(input) {
    const response = await api.post('/uploads/import-attachments/uploads', input)
    return response.data.data
  },
  async signPart(input) {
    const response = await api.post('/uploads/import-attachments/uploads/part-url', input)
    return response.data.data
  },
  putPart: putPartXhr,
  async complete(input) {
    await api.post('/uploads/import-attachments/uploads/complete', input)
  },
  async abort(input) {
    await api.post('/uploads/import-attachments/uploads/abort', input)
  },
}

export async function uploadImportAttachment(input: {
  messageId: string
  file: File
  onProgress?: (percent: number) => void
  dependencies?: ImportAttachmentUploadDependencies
}) {
  const { messageId, file } = input
  if (file.size <= 0) throw new Error('Empty files cannot be uploaded')
  if (file.size > LARGE_UPLOAD_MAX_BYTES) throw new Error('File exceeds the 50 GB size limit')
  const dependencies = input.dependencies ?? defaultDependencies
  const mimeType = file.type || 'application/octet-stream'
  const withMessage = (identity: { uploadId: string; storageKey: string }) => ({
    messageId,
    ...identity,
  })

  await runMultipartUpload(
    file,
    {
      initiate: () =>
        dependencies.initiate({ messageId, fileName: file.name, mimeType, fileSize: file.size }),
      signPart: (identity, partNumber) =>
        dependencies.signPart({ ...withMessage(identity), partNumber }),
      putPart: dependencies.putPart,
      complete: (identity, parts) =>
        dependencies.complete({
          ...withMessage(identity),
          fileName: file.name,
          mimeType,
          fileSize: file.size,
          parts,
        }),
      abort: (identity) => dependencies.abort(withMessage(identity)),
    },
    input.onProgress,
  )
}
