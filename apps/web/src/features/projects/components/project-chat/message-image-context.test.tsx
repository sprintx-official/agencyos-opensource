// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { FileAttachment } from './file-attachment'
import { getContextMenuImageId } from './message-image-context'

describe('getContextMenuImageId', () => {
  it('returns the file id from the image under the pointer', () => {
    const closest = vi.fn().mockReturnValue({
      dataset: { copyImageId: 'image-1' },
    })

    expect(getContextMenuImageId({ closest } as unknown as EventTarget)).toBe('image-1')
    expect(closest).toHaveBeenCalledWith('[data-copy-image-id]')
  })

  it('returns undefined when the pointer is outside an image', () => {
    expect(
      getContextMenuImageId({
        closest: vi.fn().mockReturnValue(null),
      } as unknown as EventTarget),
    ).toBeUndefined()
  })
})

describe('FileAttachment', () => {
  it('marks an available image with its file id', () => {
    const html = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <FileAttachment
          file={{
            fileId: 'image-1',
            fileName: 'selected.png',
            fileSize: 1024,
            mimeType: 'image/png',
            previewUrl: 'https://cdn.example/selected.png',
          }}
        />
      </QueryClientProvider>,
    )

    expect(html).toContain('data-copy-image-id="image-1"')
  })
})
