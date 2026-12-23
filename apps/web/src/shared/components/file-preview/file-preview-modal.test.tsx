// @vitest-environment jsdom

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FilePreviewModal, PreviewActions } from './file-preview-modal'
import { DOCX_MIME_TYPE } from './file-preview-types'

vi.mock('./file-preview-content', () => ({
  FilePreviewContent: ({ file }: { file: { fileName: string } }) => (
    <div data-preview-content>{file.fileName}</div>
  ),
}))

const imageFile = {
  fileId: 'image-1',
  fileName: 'screenshot.jpg',
  fileSize: 1024,
  mimeType: 'image/jpeg',
  url: 'https://cdn.example/screenshot.jpg',
}

afterEach(() => {
  document.body.replaceChildren()
})

describe('PreviewActions', () => {
  it('shows Copy image for images and disables it while copying', () => {
    const html = renderToStaticMarkup(
      <PreviewActions file={imageFile} copying onCopy={() => {}} onClose={() => {}} />,
    )

    expect(html).toContain('aria-label="Copy image"')
    expect(html).toContain('disabled=""')
  })

  it('hides Copy image for non-image files', () => {
    const html = renderToStaticMarkup(
      <PreviewActions
        file={{ ...imageFile, mimeType: 'application/pdf' }}
        copying={false}
        onCopy={() => {}}
        onClose={() => {}}
      />,
    )

    expect(html).not.toContain('aria-label="Copy image"')
  })
})

describe('FilePreviewModal', () => {
  it('passes a DOCX file to the shared preview content', () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)

    act(() =>
      root.render(
        <FilePreviewModal
          files={[{ ...imageFile, fileName: 'Brief.docx', mimeType: DOCX_MIME_TYPE }]}
          initialIndex={0}
          onClose={() => {}}
        />,
      ),
    )

    expect(document.querySelector('[data-preview-content]')?.textContent).toBe('Brief.docx')
    act(() => root.unmount())
  })
})
