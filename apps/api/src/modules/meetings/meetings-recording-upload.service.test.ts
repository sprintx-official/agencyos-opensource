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
import { s3 } from '../../shared/lib/storage'
import {
  abortMeetingRecordingUpload,
  completeMeetingRecordingUpload,
  initiateMeetingRecordingUpload,
  MeetingRecordingUploadError,
  signMeetingRecordingPart,
} from './meetings-recording-upload.service'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    meeting: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  },
}))

vi.mock('../../shared/lib/storage', () => ({
  R2_BUCKET: 'recordings-bucket',
  s3: {
    send: vi.fn(),
  },
}))

vi.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: vi.fn(),
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: {
    warn: vi.fn(),
  },
}))

const actor = { userId: 'owner-1', role: 'OWNER' }
const identity = {
  meetingId: 'meeting-1',
  uploadId: 'upload-1',
  storageKey: 'recordings/meeting-1/recording.mp4',
}

describe('meeting recording multipart upload service', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue({
      id: 'meeting-1',
      recordingStorageKey: null,
    } as never)
  })

  it('authorizes and initiates an R2 multipart upload', async () => {
    vi.mocked(s3.send).mockResolvedValue({ UploadId: 'upload-1' } as never)

    const result = await initiateMeetingRecordingUpload(
      'meeting-1',
      {
        fileName: 'quarterly review.mp4',
        mimeType: 'video/mp4',
        fileSize: 8 * 1024 * 1024 * 1024,
      },
      actor,
    )

    expect(result).toEqual({
      uploadId: 'upload-1',
      storageKey: expect.stringMatching(/^recordings\/meeting-1\/.+\.mp4$/),
      partSize: 64 * 1024 * 1024,
    })
    expect(s3.send).toHaveBeenCalledWith(expect.any(CreateMultipartUploadCommand))
    expect(vi.mocked(s3.send).mock.calls[0][0].input).toEqual({
      Bucket: 'recordings-bucket',
      Key: result.storageKey,
      ContentType: 'video/mp4',
    })
  })

  it('does not initiate an upload when the meeting is not editable', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue(null)

    await expect(
      initiateMeetingRecordingUpload(
        'meeting-1',
        { fileName: 'meeting.mp4', mimeType: 'video/mp4', fileSize: 1024 },
        actor,
      ),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })

    expect(s3.send).not.toHaveBeenCalled()
  })

  it('does not overwrite a recording attached concurrently during bot import', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue({
      id: 'meeting-1',
      recordingStorageKey: null,
    } as never)
    vi.mocked(s3.send).mockResolvedValue({ ContentLength: 10, ContentType: 'video/mp4' } as never)
    const transaction = {
      meeting: { updateMany: vi.fn().mockResolvedValue({ count: 0 }), findUnique: vi.fn() },
    }
    prisma.$transaction = vi.fn(async (run) => run(transaction))
    await expect(
      completeMeetingRecordingUpload(
        {
          meetingId: 'meeting-1',
          uploadId: 'upload-1',
          storageKey: 'recordings/meeting-1/import.mp4',
          fileName: 'import.mp4',
          mimeType: 'video/mp4',
          fileSize: 10,
          parts: [{ partNumber: 1, etag: 'etag' }],
        },
        actor,
        { onlyIfEmpty: true },
      ),
    ).rejects.toMatchObject({ code: 'INVALID_UPLOAD' })
    expect(transaction.meeting.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'meeting-1',
          recordingStorageKey: null,
          deletedAt: null,
        }),
      }),
    )
    expect(prisma.meeting.update).not.toHaveBeenCalled()
    expect(
      vi
        .mocked(s3.send)
        .mock.calls.some(
          ([command]) =>
            command instanceof DeleteObjectCommand &&
            command.input.Key === 'recordings/meeting-1/import.mp4',
        ),
    ).toBe(true)
  })

  it('signs one authorized upload part for fifteen minutes', async () => {
    vi.mocked(getSignedUrl).mockResolvedValue('https://r2.test/signed-part')

    const result = await signMeetingRecordingPart({ ...identity, partNumber: 3 }, actor)

    expect(result).toEqual({ url: 'https://r2.test/signed-part' })
    expect(getSignedUrl).toHaveBeenCalledWith(s3, expect.any(UploadPartCommand), { expiresIn: 900 })
    const command = vi.mocked(getSignedUrl).mock.calls[0][1] as UploadPartCommand
    expect(command.input).toEqual({
      Bucket: 'recordings-bucket',
      Key: identity.storageKey,
      UploadId: 'upload-1',
      PartNumber: 3,
    })
  })

  it('rejects storage keys outside the meeting recording prefix', async () => {
    await expect(
      signMeetingRecordingPart(
        {
          ...identity,
          storageKey: 'recordings/another-meeting/recording.mp4',
          partNumber: 1,
        },
        actor,
      ),
    ).rejects.toMatchObject({ code: 'INVALID_UPLOAD' })

    expect(getSignedUrl).not.toHaveBeenCalled()
  })

  it('completes, verifies, saves metadata, and deletes the replaced recording', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue({
      id: 'meeting-1',
      recordingStorageKey: 'recordings/meeting-1/old.mp4',
    } as never)
    vi.mocked(s3.send)
      .mockResolvedValueOnce({} as never)
      .mockResolvedValueOnce({ ContentLength: 1024, ContentType: 'video/mp4' } as never)
      .mockResolvedValueOnce({} as never)
    vi.mocked(prisma.meeting.update).mockResolvedValue({
      id: 'meeting-1',
      recordingStorageKey: identity.storageKey,
      updatedAt: new Date('2026-07-23T08:00:00.000Z'),
    } as never)

    const result = await completeMeetingRecordingUpload(
      {
        ...identity,
        fileName: 'meeting.mp4',
        mimeType: 'video/mp4',
        fileSize: 1024,
        parts: [
          { partNumber: 1, etag: '"etag-1"' },
          { partNumber: 2, etag: '"etag-2"' },
        ],
      },
      actor,
    )

    expect(result).toEqual(expect.objectContaining({ recordingStorageKey: identity.storageKey }))
    expect(s3.send).toHaveBeenNthCalledWith(1, expect.any(CompleteMultipartUploadCommand))
    expect(s3.send).toHaveBeenNthCalledWith(2, expect.any(HeadObjectCommand))
    expect(prisma.meeting.update).toHaveBeenCalledWith({
      where: { id: 'meeting-1' },
      data: {
        recordingStorageKey: identity.storageKey,
        recordingMimeType: 'video/mp4',
        transcript: null,
        keyOutcomes: null,
        transcriptStatus: 'NONE',
        transcriptError: null,
      },
      select: { id: true, recordingStorageKey: true, updatedAt: true },
    })
    expect(s3.send).toHaveBeenNthCalledWith(3, expect.any(DeleteObjectCommand))
    expect((vi.mocked(s3.send).mock.calls[2][0] as DeleteObjectCommand).input.Key).toBe(
      'recordings/meeting-1/old.mp4',
    )
  })

  it('deletes a completed object whose size does not match the declaration', async () => {
    vi.mocked(s3.send)
      .mockResolvedValueOnce({} as never)
      .mockResolvedValueOnce({ ContentLength: 900, ContentType: 'video/mp4' } as never)
      .mockResolvedValueOnce({} as never)

    await expect(
      completeMeetingRecordingUpload(
        {
          ...identity,
          fileName: 'meeting.mp4',
          mimeType: 'video/mp4',
          fileSize: 1024,
          parts: [{ partNumber: 1, etag: '"etag-1"' }],
        },
        actor,
      ),
    ).rejects.toEqual(
      expect.objectContaining<Partial<MeetingRecordingUploadError>>({ code: 'INVALID_OBJECT' }),
    )

    expect(prisma.meeting.update).not.toHaveBeenCalled()
    expect(s3.send).toHaveBeenNthCalledWith(3, expect.any(DeleteObjectCommand))
  })

  it('deletes the completed object when saving meeting metadata fails', async () => {
    vi.mocked(s3.send)
      .mockResolvedValueOnce({} as never)
      .mockResolvedValueOnce({ ContentLength: 1024, ContentType: 'video/mp4' } as never)
      .mockResolvedValueOnce({} as never)
    vi.mocked(prisma.meeting.update).mockRejectedValue(new Error('database unavailable'))

    await expect(
      completeMeetingRecordingUpload(
        {
          ...identity,
          fileName: 'meeting.mp4',
          mimeType: 'video/mp4',
          fileSize: 1024,
          parts: [{ partNumber: 1, etag: '"etag-1"' }],
        },
        actor,
      ),
    ).rejects.toThrow('database unavailable')

    expect(s3.send).toHaveBeenNthCalledWith(3, expect.any(DeleteObjectCommand))
  })

  it('aborts an authorized multipart upload', async () => {
    vi.mocked(s3.send).mockResolvedValue({} as never)

    await abortMeetingRecordingUpload(identity, actor)

    expect(s3.send).toHaveBeenCalledWith(expect.any(AbortMultipartUploadCommand))
  })
})
