import { describe, expect, it, vi } from 'vitest'
import {
  createPendingUpload,
  readyFileAttachments,
  replacePendingUpload,
  revokePendingPreview,
  updatePendingUploadProgress,
} from './composer-pending-files'

describe('composer pending files', () => {
  it('creates an immediate local preview for an image', () => {
    const file = new File(['image'], 'image.png', { type: 'image/png' })
    const createObjectUrl = vi.fn().mockReturnValue('blob:image')

    expect(createPendingUpload(file, 'upload-1', createObjectUrl)).toEqual({
      fileId: 'upload-1',
      fileName: 'image.png',
      fileSize: 5,
      mimeType: 'image/png',
      previewUrl: 'blob:image',
      localPreviewUrl: 'blob:image',
      uploading: true,
      progress: 0,
    })
  })

  it('creates an immediate local preview for each previewable file type', () => {
    const createObjectUrl = vi.fn().mockReturnValue('blob:brief')
    const previewableFiles = [
      new File(['pdf'], 'brief.pdf', { type: 'application/pdf' }),
      new File(['video'], 'recording.mp4', { type: 'video/mp4' }),
      new File(['markdown'], 'notes.md', { type: 'text/markdown' }),
      new File(['docx'], 'brief.docx', {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    ]

    previewableFiles.forEach((file, index) => {
      expect(createPendingUpload(file, `upload-${index}`, createObjectUrl)).toMatchObject({
        fileId: `upload-${index}`,
        previewUrl: 'blob:brief',
        localPreviewUrl: 'blob:brief',
        uploading: true,
      })
    })
    expect(createObjectUrl).toHaveBeenCalledTimes(4)
  })

  it('does not create an object URL for a non-previewable file', () => {
    const file = new File(['archive'], 'archive.zip', { type: 'application/zip' })
    const createObjectUrl = vi.fn()

    expect(createPendingUpload(file, 'upload-1', createObjectUrl)).toMatchObject({
      fileId: 'upload-1',
      previewUrl: undefined,
      localPreviewUrl: undefined,
      uploading: true,
    })
    expect(createObjectUrl).not.toHaveBeenCalled()
  })

  it('replaces temporary metadata with the uploaded attachment', () => {
    const pending = createPendingUpload(
      new File(['image'], 'image.png', { type: 'image/png' }),
      'upload-1',
      () => 'blob:image',
    )
    const uploaded = {
      fileId: 'file-1',
      fileName: 'image.png',
      fileSize: 5,
      mimeType: 'image/png',
      previewUrl: 'https://cdn.example/image.png',
    }

    expect(replacePendingUpload([pending], 'upload-1', uploaded)).toEqual([uploaded])
  })

  it('updates progress and revokes a local preview', () => {
    const pending = createPendingUpload(
      new File(['image'], 'image.png', { type: 'image/png' }),
      'upload-1',
      () => 'blob:image',
    )
    const revoke = vi.fn()

    expect(updatePendingUploadProgress([pending], 'upload-1', 62)[0].progress).toBe(62)
    revokePendingPreview(pending, revoke)
    expect(revoke).toHaveBeenCalledWith('blob:image')
  })

  it('builds the send payload from uploaded files only', () => {
    const uploading = createPendingUpload(
      new File(['image'], 'image.png', { type: 'image/png' }),
      'upload-1',
      () => 'blob:image',
    )

    expect(
      readyFileAttachments([
        uploading,
        {
          fileId: 'file-1',
          fileName: 'brief.pdf',
          fileSize: 5,
          mimeType: 'application/pdf',
          previewUrl: 'https://cdn.example/brief.pdf',
        },
      ]),
    ).toEqual([
      {
        fileId: 'file-1',
        fileName: 'brief.pdf',
        fileSize: 5,
        mimeType: 'application/pdf',
      },
    ])
  })

  it('carries voice-note duration and waveform into the send payload', () => {
    expect(
      readyFileAttachments([
        {
          fileId: 'voice-1',
          fileName: 'voice-1.m4a',
          fileSize: 9,
          mimeType: 'audio/mp4',
          durationMs: 4200,
          waveform: [0.2, 1, 0.5],
        },
      ]),
    ).toEqual([
      {
        fileId: 'voice-1',
        fileName: 'voice-1.m4a',
        fileSize: 9,
        mimeType: 'audio/mp4',
        durationMs: 4200,
        waveform: [0.2, 1, 0.5],
      },
    ])
  })
})
