// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FileAttachment } from './file-attachment'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []
const client = new QueryClient()

function withQuery(node: React.ReactNode) {
  return <QueryClientProvider client={client}>{node}</QueryClientProvider>
}

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('FileAttachment', () => {
  it('keeps video playback inline instead of opening the preview modal', () => {
    const onClick = vi.fn()
    const html = renderToStaticMarkup(
      withQuery(
        <FileAttachment
          file={{
            fileId: 'video-1',
            fileName: 'Demo.mp4',
            fileSize: 4096,
            mimeType: 'video/mp4',
            previewUrl: 'https://cdn.example/demo.mp4',
          }}
          onClick={onClick}
        />,
      ),
    )
    expect(html).toContain('aria-label="Video: Demo.mp4"')
    expect(html).toContain('aspect-video')
    const container = document.createElement('div')
    container.innerHTML = html
    expect(container.querySelector('[aria-label="Video: Demo.mp4"]')?.closest('button')).toBeNull()
    expect(onClick).not.toHaveBeenCalled()
  })

  it('reserves image space while its preview URL loads', () => {
    const html = renderToStaticMarkup(
      withQuery(
        <FileAttachment
          file={{
            fileId: 'image-1',
            fileName: 'delivery.png',
            fileSize: 232_200,
            mimeType: 'image/png',
          }}
        />,
      ),
    )

    expect(html).toContain('h-[200px]')
    expect(html).toContain('w-[280px]')
  })

  it('keeps loaded images in the reserved footprint', () => {
    const html = renderToStaticMarkup(
      withQuery(
        <FileAttachment
          file={{
            fileId: 'image-1',
            fileName: 'delivery.png',
            fileSize: 232_200,
            mimeType: 'image/png',
            previewUrl: 'https://cdn.example/delivery.png',
          }}
        />,
      ),
    )

    expect(html).toContain('h-[200px] w-[280px]')
  })

  it('renders audio attachments with the accessible waveform player', () => {
    const html = renderToStaticMarkup(
      withQuery(
        <FileAttachment
          file={{
            fileId: 'audio-1',
            fileName: 'voice.webm',
            fileSize: 24_000,
            mimeType: 'audio/webm',
            previewUrl: 'https://cdn.example/voice.webm',
          }}
        />,
      ),
    )

    expect(html).toContain('aria-label="Voice message: voice.webm"')
    expect(html).toContain('aria-label="Seek voice message"')
    expect(html).not.toContain('controls=""')
  })

  it('opens an attached PDF in the preview viewer', () => {
    const onClick = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)

    act(() => {
      root.render(
        withQuery(
          <FileAttachment
            file={{
              fileId: 'pdf-1',
              fileName: 'AgencyOS.pdf',
              fileSize: 232_200,
              mimeType: 'application/pdf',
              previewUrl: 'https://cdn.example/agencyos.pdf',
            }}
            onClick={onClick}
          />,
        ),
      )
    })

    const preview = container.querySelector('button[aria-label="Preview AgencyOS.pdf"]')
    expect(preview).not.toBeNull()
    act(() => preview?.dispatchEvent(new MouseEvent('click', { bubbles: true })))
    expect(onClick).toHaveBeenCalledWith('https://cdn.example/agencyos.pdf')
  })

  it('opens an attached DOCX in the preview viewer', () => {
    const onClick = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)

    act(() => {
      root.render(
        withQuery(
          <FileAttachment
            file={{
              fileId: 'docx-1',
              fileName: 'Tech news.docx',
              fileSize: 16_400,
              mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
              previewUrl: 'https://cdn.example/tech-news.docx',
            }}
            onClick={onClick}
          />,
        ),
      )
    })

    const preview = container.querySelector('button[aria-label="Preview Tech news.docx"]')
    expect(preview).not.toBeNull()
    act(() => preview?.dispatchEvent(new MouseEvent('click', { bubbles: true })))
    expect(onClick).toHaveBeenCalledWith('https://cdn.example/tech-news.docx')
  })
})
