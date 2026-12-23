import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PendingFiles } from './composer-toolbar'

describe('PendingFiles', () => {
  it('renders an image thumbnail and upload progress', () => {
    const html = renderToStaticMarkup(
      <PendingFiles
        files={[
          {
            fileId: 'upload-1',
            fileName: 'image.png',
            fileSize: 5,
            mimeType: 'image/png',
            previewUrl: 'blob:image',
            uploading: true,
            progress: 62,
          },
        ]}
        onRemove={() => {}}
        onPreview={() => {}}
      />,
    )

    expect(html).toContain('<img')
    expect(html).toContain('src="blob:image"')
    expect(html).toContain('62%')
    expect(html).toContain('aria-label="Remove image.png"')
    expect(html).toContain('aria-label="Preview image.png"')
  })

  it('opens previewable non-image files from their compact chips', () => {
    const html = renderToStaticMarkup(
      <PendingFiles
        files={[
          {
            fileId: 'file-1',
            fileName: 'recording.mp4',
            fileSize: 5,
            mimeType: 'video/mp4',
            previewUrl: 'blob:recording',
          },
        ]}
        onRemove={() => {}}
        onPreview={() => {}}
      />,
    )

    expect(html).toContain('recording.mp4')
    expect(html).toContain('aria-label="Preview recording.mp4"')
    expect(html).not.toContain('<img')
  })
})
