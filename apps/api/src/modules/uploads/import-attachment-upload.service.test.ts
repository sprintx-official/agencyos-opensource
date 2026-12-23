import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  UploadPartCommand,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { prisma } from '../../shared/lib/prisma'
import { checkConversationAccess } from '../../shared/lib/conversation-access'
import { s3 } from '../../shared/lib/storage'
import { enqueueAttachmentExtraction } from '../file-intelligence/worker'
import {
  abortImportAttachmentUpload,
  completeImportAttachmentUpload,
  ImportAttachmentUploadError,
  initiateImportAttachmentUpload,
  signImportAttachmentUploadPart,
} from './import-attachment-upload.service'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    message: { findFirst: vi.fn() },
    attachment: {
      create: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
}))

vi.mock('../../shared/lib/conversation-access', () => ({
  checkConversationAccess: vi.fn(),
}))

vi.mock('../../shared/lib/storage', () => ({
  R2_BUCKET: 'attachments-bucket',
  s3: { send: vi.fn() },
}))

vi.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: vi.fn(),
}))

vi.mock('../file-intelligence/worker', () => ({
  enqueueAttachmentExtraction: vi.fn(),
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: { warn: vi.fn() },
}))

const actor = { userId: 'owner-1', role: 'OWNER' }
const message = {
  id: 'message-1',
  conversationId: 'conversation-1',
  conversation: {
    type: 'IMPORTED',
    accountId: 'account-1',
    projectId: 'project-1',
  },
}
const identity = {
  messageId: 'message-1',
  uploadId: 'upload-1',
  storageKey: 'attachments/imported/message-1/owner-1/file.zip',
}

describe('import attachment multipart service', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(prisma.message.findFirst).mockResolvedValue(message as never)
    vi.mocked(checkConversationAccess).mockResolvedValue({
      ok: true,
      conversation: {
        id: 'conversation-1',
        type: 'IMPORTED',
        accountId: 'account-1',
        projectId: 'project-1',
        deletedAt: null,
      },
    })
  })

  it('authorizes and initiates a scoped multipart upload', async () => {
    vi.mocked(s3.send).mockResolvedValue({ UploadId: 'upload-1' } as never)

    const result = await initiateImportAttachmentUpload(
      'message-1',
      {
        fileName: 'project archive.zip',
        mimeType: 'application/zip',
        fileSize: 50 * 1024 * 1024 * 1024,
      },
      actor,
    )

    expect(result).toEqual({
      uploadId: 'upload-1',
      storageKey: expect.stringMatching(/^attachments\/imported\/message-1\/owner-1\/.+\.zip$/),
      partSize: 64 * 1024 * 1024,
    })
    expect(s3.send).toHaveBeenCalledWith(expect.any(CreateMultipartUploadCommand))
  })

  it('does not touch storage when message access is denied', async () => {
    vi.mocked(checkConversationAccess).mockResolvedValue({
      ok: false,
      conversation: null,
      reason: 'forbidden',
    })

    await expect(
      initiateImportAttachmentUpload(
        'message-1',
        { fileName: 'file.zip', mimeType: 'application/zip', fileSize: 1024 },
        actor,
      ),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })

    expect(s3.send).not.toHaveBeenCalled()
  })

  it('signs authorized parts and rejects a foreign storage key', async () => {
    vi.mocked(getSignedUrl).mockResolvedValue('https://r2.test/part')

    await expect(
      signImportAttachmentUploadPart({ ...identity, partNumber: 2 }, actor),
    ).resolves.toEqual({ url: 'https://r2.test/part' })
    expect(getSignedUrl).toHaveBeenCalledWith(s3, expect.any(UploadPartCommand), {
      expiresIn: 900,
    })

    await expect(
      signImportAttachmentUploadPart(
        {
          ...identity,
          storageKey: 'attachments/imported/message-1/other-user/file.zip',
          partNumber: 1,
        },
        actor,
      ),
    ).rejects.toMatchObject({ code: 'INVALID_UPLOAD' })
  })

  it('verifies and stores an exact large-file size without extraction', async () => {
    const fileSize = 50 * 1024 * 1024 * 1024
    vi.mocked(s3.send)
      .mockResolvedValueOnce({} as never)
      .mockResolvedValueOnce({
        ContentLength: fileSize,
        ContentType: 'application/zip',
      } as never)
    vi.mocked(prisma.attachment.create).mockResolvedValue({
      id: 'attachment-1',
      fileName: 'archive.zip',
      fileSize: 2_147_483_647,
      exactFileSize: String(fileSize),
    } as never)

    const result = await completeImportAttachmentUpload(
      {
        ...identity,
        fileName: 'archive.zip',
        mimeType: 'application/zip',
        fileSize,
        parts: [{ partNumber: 1, etag: '"etag-1"' }],
      },
      actor,
    )

    expect(result).toEqual(expect.objectContaining({ id: 'attachment-1', fileSize }))
    expect(result).not.toHaveProperty('exactFileSize')
    expect(prisma.attachment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        fileSize: 2_147_483_647,
        exactFileSize: String(fileSize),
        accountId: 'account-1',
        projectId: 'project-1',
      }),
    })
    expect(enqueueAttachmentExtraction).not.toHaveBeenCalled()
  })

  it('deletes a completed object that does not match the declaration', async () => {
    vi.mocked(s3.send)
      .mockResolvedValueOnce({} as never)
      .mockResolvedValueOnce({ ContentLength: 100, ContentType: 'application/zip' } as never)
      .mockResolvedValueOnce({} as never)

    await expect(
      completeImportAttachmentUpload(
        {
          ...identity,
          fileName: 'archive.zip',
          mimeType: 'application/zip',
          fileSize: 200,
          parts: [{ partNumber: 1, etag: '"etag-1"' }],
        },
        actor,
      ),
    ).rejects.toEqual(
      expect.objectContaining<Partial<ImportAttachmentUploadError>>({ code: 'INVALID_OBJECT' }),
    )

    expect(prisma.attachment.create).not.toHaveBeenCalled()
    expect(s3.send).toHaveBeenNthCalledWith(3, expect.any(DeleteObjectCommand))
  })

  it('deletes storage and the attachment row when persistence fails', async () => {
    vi.mocked(s3.send)
      .mockResolvedValueOnce({} as never)
      .mockResolvedValueOnce({ ContentLength: 1024, ContentType: 'text/plain' } as never)
      .mockResolvedValueOnce({} as never)
    vi.mocked(prisma.attachment.create).mockRejectedValue(new Error('database unavailable'))

    await expect(
      completeImportAttachmentUpload(
        {
          ...identity,
          fileName: 'notes.txt',
          mimeType: 'text/plain',
          fileSize: 1024,
          parts: [{ partNumber: 1, etag: '"etag-1"' }],
        },
        actor,
      ),
    ).rejects.toThrow('database unavailable')

    expect(s3.send).toHaveBeenNthCalledWith(3, expect.any(DeleteObjectCommand))
    expect(prisma.attachment.deleteMany).not.toHaveBeenCalled()
  })

  it('aborts an authorized multipart upload', async () => {
    vi.mocked(s3.send).mockResolvedValue({} as never)

    await abortImportAttachmentUpload(identity, actor)

    expect(s3.send).toHaveBeenCalledWith(expect.any(AbortMultipartUploadCommand))
    expect(s3.send).not.toHaveBeenCalledWith(expect.any(CompleteMultipartUploadCommand))
    expect(s3.send).not.toHaveBeenCalledWith(expect.any(HeadObjectCommand))
  })
})
