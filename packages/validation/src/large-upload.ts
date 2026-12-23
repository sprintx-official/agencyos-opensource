import { z } from 'zod'

export const LARGE_UPLOAD_MAX_BYTES = 50 * 1024 * 1024 * 1024
export const MULTIPART_UPLOAD_PART_SIZE_BYTES = 64 * 1024 * 1024
export const LARGE_UPLOAD_MAX_PARTS = Math.ceil(
  LARGE_UPLOAD_MAX_BYTES / MULTIPART_UPLOAD_PART_SIZE_BYTES,
)

const importAttachmentUploadIdentitySchema = z.object({
  messageId: z.string().uuid(),
  uploadId: z.string().trim().min(1).max(1024),
  storageKey: z.string().trim().min(1).max(1024),
})

const importAttachmentUploadFileSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(255),
  fileSize: z.number().int().positive().max(LARGE_UPLOAD_MAX_BYTES),
})

const completedUploadPartSchema = z.object({
  partNumber: z.number().int().min(1).max(10_000),
  etag: z.string().trim().min(1).max(512),
})

export const importAttachmentUploadInitSchema = importAttachmentUploadFileSchema.extend({
  messageId: z.string().uuid(),
})

export const importAttachmentUploadPartSchema = importAttachmentUploadIdentitySchema.extend({
  partNumber: z.number().int().min(1).max(10_000),
})

export const importAttachmentUploadCompleteSchema = importAttachmentUploadIdentitySchema
  .extend({
    ...importAttachmentUploadFileSchema.shape,
    parts: z.array(completedUploadPartSchema).min(1).max(LARGE_UPLOAD_MAX_PARTS),
  })
  .superRefine((value, ctx) => {
    for (let index = 1; index < value.parts.length; index += 1) {
      if (value.parts[index].partNumber > value.parts[index - 1].partNumber) continue
      ctx.addIssue({
        code: 'custom',
        path: ['parts', index, 'partNumber'],
        message: 'Part numbers must be unique and ascending',
      })
    }
  })

export const importAttachmentUploadAbortSchema = importAttachmentUploadIdentitySchema
