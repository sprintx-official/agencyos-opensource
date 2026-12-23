import { describe, expect, it } from 'vitest'
import { DOCX_MIME_TYPE, getFilePreviewKind } from './file-preview-types'

describe('file preview types', () => {
  it('recognizes the official DOCX MIME type', () => {
    expect(getFilePreviewKind({ mimeType: DOCX_MIME_TYPE, fileName: 'brief.bin' })).toBe('docx')
  })

  it('recognizes DOCX filenames only for generic MIME types', () => {
    expect(
      getFilePreviewKind({ mimeType: 'application/octet-stream', fileName: 'BRIEF.DOCX' }),
    ).toBe('docx')
    expect(getFilePreviewKind({ mimeType: 'application/zip', fileName: 'brief.docx' })).toBe('docx')
    expect(getFilePreviewKind({ mimeType: '', fileName: 'brief.docx' })).toBe('docx')
  })

  it('rejects legacy, macro-enabled, and misleading Word files', () => {
    expect(getFilePreviewKind({ mimeType: 'application/msword', fileName: 'brief.doc' })).toBeNull()
    expect(
      getFilePreviewKind({ mimeType: 'application/msword', fileName: 'brief.docx' }),
    ).toBeNull()
    expect(
      getFilePreviewKind({
        mimeType: 'application/vnd.ms-word.document.macroenabled.12',
        fileName: 'brief.docx',
      }),
    ).toBeNull()
    expect(
      getFilePreviewKind({ mimeType: 'application/octet-stream', fileName: 'brief.docm' }),
    ).toBeNull()
    expect(
      getFilePreviewKind({ mimeType: 'application/octet-stream', fileName: 'brief.docx.exe' }),
    ).toBeNull()
  })

  it('preserves existing preview kinds', () => {
    expect(getFilePreviewKind({ mimeType: 'image/png', fileName: 'image.png' })).toBe('image')
    expect(getFilePreviewKind({ mimeType: 'application/pdf', fileName: 'file.pdf' })).toBe('pdf')
    expect(getFilePreviewKind({ mimeType: 'video/mp4', fileName: 'clip.mp4' })).toBe('video')
    expect(getFilePreviewKind({ mimeType: 'audio/mpeg', fileName: 'song.mp3' })).toBe('audio')
    expect(getFilePreviewKind({ mimeType: 'application/json', fileName: 'data.json' })).toBe('text')
  })
})
