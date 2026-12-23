// @vitest-environment jsdom

import { act, useEffect } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  document: vi.fn(),
}))

vi.mock('@/shared/lib/api', () => ({ api: { get: mocks.get } }))

vi.mock('@/shared/components/file-preview/docx-viewer', () => ({
  DocxViewer: ({ file }: { file: { fileName: string } }) => (
    <div data-testid="docx-preview">{file.fileName}</div>
  ),
}))

vi.mock('react-pdf', () => ({
  pdfjs: { GlobalWorkerOptions: {} },
  Document: ({
    children,
    file,
    onLoadSuccess,
  }: {
    children: React.ReactNode
    file: Blob
    onLoadSuccess: (pdf: { numPages: number }) => void
  }) => {
    mocks.document(file)
    useEffect(() => {
      onLoadSuccess({ numPages: 100 })
    }, [onLoadSuccess])
    return <div>{children}</div>
  },
  Page: () => <canvas />,
}))

import { FilePreviewModal } from './file-preview-modal'
import { FilePreviewContent } from './file-preview-content'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

beforeEach(() => {
  mocks.get.mockResolvedValue({ data: new Blob(['PDF'], { type: 'application/pdf' }) })
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe('FilePreviewModal', () => {
  it('supports PDF page and zoom shortcuts without taking browser shortcuts', async () => {
    renderPreview({
      fileId: 'pdf-1',
      fileName: 'proposal.pdf',
      mimeType: 'application/pdf',
      url: 'https://cdn.example/proposal.pdf',
    })
    await act(async () => {})
    await flushPdf()
    expect(document.body.textContent).toContain('1 / 100')
    const key = (value: string, ctrlKey = false) => {
      const event = new KeyboardEvent('keydown', {
        key: value,
        ctrlKey,
        bubbles: true,
        cancelable: true,
      })
      act(() => document.activeElement?.dispatchEvent(event))
      return event
    }
    expect(key('PageDown').defaultPrevented).toBe(true)
    expect(document.body.textContent).toContain('2 / 100')
    key('ArrowRight')
    expect(document.body.textContent).toContain('3 / 100')
    key('End')
    expect(document.body.textContent).toContain('100 / 100')
    key('Home')
    expect(document.body.textContent).toContain('1 / 100')
    key('+')
    expect(document.body.textContent).toContain('120%')
    key('0')
    expect(document.body.textContent).toContain('100%')
    expect(key('+', true).defaultPrevented).toBe(false)
    expect(document.body.textContent).toContain('100%')
    expect(document.body.querySelector('[role="dialog"]')?.getAttribute('aria-label')).toBe(
      'File preview: proposal.pdf',
    )
    expect(
      document.body.querySelector('[aria-label="PDF document preview"]')?.getAttribute('tabindex'),
    ).toBe('0')
  })

  it('keeps keyboard focus in the preview and restores it to the opener on close', () => {
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([
      {},
    ] as unknown as DOMRectList)
    const opener = document.createElement('button')
    document.body.append(opener)
    opener.focus()
    renderPreview({
      fileId: 'image-1',
      fileName: 'design.png',
      mimeType: 'image/png',
      url: 'https://cdn.example/design.png',
    })
    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"]')!
    const buttons = dialog.querySelectorAll<HTMLButtonElement>('button:not([disabled])')
    const close = dialog.querySelector<HTMLButtonElement>('[aria-label="Close"]')!
    close.focus()
    act(() =>
      close.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }),
      ),
    )
    expect(document.activeElement).toBe(buttons[0])
    act(() =>
      document.activeElement?.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Tab',
          shiftKey: true,
          bubbles: true,
          cancelable: true,
        }),
      ),
    )
    expect(document.activeElement).toBe(close)
    act(() => roots.pop()?.unmount())
    expect(document.activeElement).toBe(opener)
  })
  it('renders a video preview with playback controls', () => {
    renderPreview({
      fileId: 'video-1',
      fileName: 'recording.mp4',
      mimeType: 'video/mp4',
      url: 'https://cdn.example/recording.mp4',
    })

    const video = document.body.querySelector('[aria-label="Video preview"]')
    expect(video).not.toBeNull()
    expect(video?.hasAttribute('controls')).toBe(true)
  })

  it('allows Tab to reach native video playback controls', () => {
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([
      {},
    ] as unknown as DOMRectList)
    renderPreview({
      fileId: 'video-1',
      fileName: 'recording.mp4',
      mimeType: 'video/mp4',
      url: 'https://cdn.example/recording.mp4',
    })
    const close = document.body.querySelector<HTMLButtonElement>('[aria-label="Close"]')!
    close.focus()
    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    act(() => close.dispatchEvent(event))
    expect(event.defaultPrevented).toBe(false)
  })

  it('preserves browser Back and Forward shortcuts while previewing PDFs', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)
    const files = ['first', 'second'].map((name) => ({
      fileId: name,
      fileName: `${name}.pdf`,
      mimeType: 'application/pdf',
      url: `https://cdn.example/${name}.pdf`,
    }))
    act(() => root.render(<FilePreviewModal files={files} initialIndex={0} onClose={vi.fn()} />))
    await act(async () => {})
    const event = new KeyboardEvent('keydown', {
      key: 'ArrowRight',
      altKey: true,
      bubbles: true,
      cancelable: true,
    })
    act(() => document.activeElement?.dispatchEvent(event))
    expect(document.body.querySelector('header')?.textContent).toContain('first.pdf')
    expect(event.defaultPrevented).toBe(false)
  })

  it('renders a DOCX preview', () => {
    renderPreview({
      fileId: 'docx-1',
      fileName: 'proposal.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      url: 'https://cdn.example/proposal.docx',
    })

    expect(document.body.querySelector('[data-testid="docx-preview"]')?.textContent).toBe(
      'proposal.docx',
    )
  })

  it('renders a PDF without browser document controls', async () => {
    renderPreview({
      fileId: 'pdf-1',
      fileName: 'proposal.pdf',
      mimeType: 'application/pdf',
      url: 'https://cdn.example/proposal.pdf',
    })

    await flushPdf()
    expect(document.body.querySelector('iframe[title="proposal.pdf"]')).toBeNull()
    expect(document.body.querySelector('[data-testid="pdf-preview"]')).not.toBeNull()
    expect(document.body.querySelector('[aria-label="Zoom in"]')).not.toBeNull()
    expect(document.body.textContent).toContain('100%')
    expect(document.body.querySelector('header [aria-label="Zoom in"]')).not.toBeNull()
    expect(document.body.querySelector('[data-testid="pdf-preview"]')?.className).toContain(
      'overflow-y-auto',
    )
  })

  it('loads PDF bytes through the authorized content endpoint', async () => {
    const pdf = new Blob(['PDF'], { type: 'application/pdf' })
    mocks.get.mockResolvedValue({ data: pdf })

    renderPreview({
      fileId: 'pdf-1',
      fileName: 'proposal.pdf',
      mimeType: 'application/pdf',
      url: 'https://cdn.example/proposal.pdf',
    })

    await act(async () => {
      await Promise.resolve()
    })
    await flushPdf()

    expect(mocks.get).toHaveBeenCalledWith('/files/pdf-1/content', { responseType: 'blob' })
    expect(mocks.document).toHaveBeenCalledWith(pdf)
  })

  it('loads and renders Markdown through the authorized content endpoint', async () => {
    mocks.get.mockResolvedValue({ data: '# Delivery notes\n\n- Ready' })

    renderPreview({
      fileId: 'markdown-1',
      fileName: 'notes.md',
      mimeType: 'text/markdown',
      url: 'https://cdn.example/notes.md',
    })

    await act(async () => {
      await Promise.resolve()
    })

    expect(mocks.get).toHaveBeenCalledWith('/files/markdown-1/content', { responseType: 'text' })
    expect(document.body.textContent).toContain('Delivery notes')
    expect(document.body.querySelector('[aria-label="Zoom in"]')).toBeNull()
    expect(document.body.querySelector('article')?.className).toContain('max-w-6xl')
  })

  it('shows the filename and open action in the viewer toolbar', () => {
    const file = {
      fileId: 'image-1',
      fileName: 'design.png',
      mimeType: 'image/png',
      url: 'https://cdn.example/design.png',
    }
    renderPreview(file)

    expect(document.body.textContent).toContain(file.fileName)
    const open = document.body.querySelector('a[aria-label="Open in new tab"]')
    expect(open?.getAttribute('href')).toBe(file.url)
  })

  it('provides image zoom controls', () => {
    renderPreview({
      fileId: 'image-1',
      fileName: 'design.png',
      mimeType: 'image/png',
      url: 'https://cdn.example/design.png',
    })

    expect(document.body.querySelector('header [aria-label="Zoom in"]')).not.toBeNull()
    expect(document.body.textContent).toContain('100%')

    act(() => {
      document.body.querySelector<HTMLButtonElement>('header [aria-label="Zoom in"]')?.click()
    })

    expect(document.body.textContent).toContain('120%')
    expect(document.body.querySelector('img')?.style.transform).toBe('scale(1.2)')
  })

  it('provides the same page navigation and zoom in contained previews', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)
    const file = {
      fileId: 'pdf-1',
      fileName: 'proposal.pdf',
      mimeType: 'application/pdf',
      url: 'https://cdn.example/proposal.pdf',
    }
    act(() => root.render(<FilePreviewContent file={file} layout="contained" />))
    await flushPdf()
    const viewport = container.querySelector<HTMLElement>('[aria-label="PDF document preview"]')!
    expect(container.textContent).toContain('1 / 100')
    act(() =>
      viewport.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }),
      ),
    )
    expect(container.textContent).toContain('100 / 100')
    act(() =>
      viewport.dispatchEvent(
        new KeyboardEvent('keydown', { key: '+', bubbles: true, cancelable: true }),
      ),
    )
    expect(container.textContent).toContain('120%')
    expect(mocks.get).toHaveBeenCalledOnce()
    expect(container.querySelector('iframe')).toBeNull()
  })
})

async function flushPdf() {
  await act(async () => {
    await import('./pdf-preview-surface')
  })
}

function renderPreview(file: { fileId: string; fileName: string; mimeType: string; url: string }) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)

  act(() => {
    root.render(<FilePreviewModal files={[file]} initialIndex={0} onClose={vi.fn()} />)
  })
}
