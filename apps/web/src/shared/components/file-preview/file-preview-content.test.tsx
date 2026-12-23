// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { FilePreviewContent } from './file-preview-content'
import { DOCX_MIME_TYPE, type PreviewFile } from './file-preview-types'

vi.mock('./docx-viewer', () => ({
  DocxViewer: ({ file }: { file: PreviewFile }) => <div data-docx-viewer>{file.fileName}</div>,
}))
vi.mock('./pdf-preview', () => ({
  PdfPreview: ({ file }: { file: PreviewFile }) => <div data-pdf-preview>{file.fileName}</div>,
}))

const baseFile: PreviewFile = {
  fileId: 'file-1',
  fileName: 'file.bin',
  fileSize: 1024,
  mimeType: 'application/octet-stream',
  url: 'https://files.example/file',
}

describe('FilePreviewContent', () => {
  it('routes DOCX files to DocxViewer', () => {
    const html = render({ ...baseFile, fileName: 'Brief.docx', mimeType: DOCX_MIME_TYPE })

    expect(html).toContain('data-docx-viewer')
    expect(html).toContain('Brief.docx')
  })

  it('fits DOCX previews inside bounded panels', () => {
    const html = renderToStaticMarkup(
      <FilePreviewContent
        file={{ ...baseFile, fileName: 'Brief.docx', mimeType: DOCX_MIME_TYPE }}
        layout="contained"
      />,
    )

    expect(html).toContain('h-[70vh]')
    expect(html).toContain('w-full')
    expect(html).not.toContain('w-[80vw]')
  })

  it.each([
    ['image/png', 'image.png', '<img'],
    ['video/mp4', 'clip.mp4', '<video'],
    ['audio/mpeg', 'song.mp3', '<audio'],
  ])('renders %s with its native browser element', (mimeType, fileName, element) => {
    expect(render({ ...baseFile, mimeType, fileName })).toContain(element)
  })

  it('uses the shared continuous PDF preview instead of an iframe', () => {
    const html = render({ ...baseFile, fileName: 'file.pdf', mimeType: 'application/pdf' })
    expect(html).toContain('data-pdf-preview')
    expect(html).not.toContain('<iframe')
  })

  it('renders text files with a loading state', () => {
    expect(render({ ...baseFile, mimeType: 'text/plain', fileName: 'notes.txt' })).toContain(
      'Loading',
    )
  })

  it('renders a download fallback for unsupported files', () => {
    const html = render({ ...baseFile, fileName: 'legacy.doc', mimeType: 'application/msword' })

    expect(html).toContain('cannot be previewed')
    expect(html).toContain('Download to view')
  })
})

function render(file: PreviewFile) {
  return renderToStaticMarkup(<FilePreviewContent file={file} />)
}
