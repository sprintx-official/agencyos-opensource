// @vitest-environment jsdom

import { act, useEffect } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PageProps } from 'react-pdf'
import { PdfPreviewSurface } from './pdf-preview-surface'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({ get: vi.fn(), page: vi.fn(), count: 1000, parsing: false }))
vi.mock('@/shared/lib/api', () => ({ api: { get: mocks.get } }))
vi.mock('react-pdf', () => ({
  pdfjs: { GlobalWorkerOptions: {} },
  Document: ({
    children,
    loading,
    className,
    onLoadSuccess,
  }: {
    children: React.ReactNode
    loading: React.ReactNode
    className: string
    onLoadSuccess: (pdf: { numPages: number }) => void
  }) => {
    useEffect(() => {
      if (!mocks.parsing) onLoadSuccess({ numPages: mocks.count })
    }, [onLoadSuccess])
    return (
      <div className={className}>
        {mocks.parsing ? <div className="react-pdf__message">{loading}</div> : children}
      </div>
    )
  },
  Page: (props: PageProps) => {
    mocks.page(props)
    return <canvas data-page={props.pageNumber} data-width={props.width} />
  },
}))

let root: Root | undefined
let resize: (() => void) | undefined
beforeEach(() => {
  mocks.parsing = false
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback
      }
      observe() {}
      disconnect() {}
    },
  )
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(700)
  mocks.get.mockResolvedValue({ data: new Blob(['PDF'], { type: 'application/pdf' }) })
})
afterEach(() => {
  if (root) act(() => root?.unmount())
  root = undefined
  document.body.replaceChildren()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

async function renderViewer(
  callbacks: { onReady?: () => void; onError?: () => void; data?: Blob } = {},
) {
  const container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  const onVisiblePageChange = vi.fn()
  const onPageCountChange = vi.fn()
  const render = (page = 1, scale = 1, fileId = 'pdf-1') =>
    act(() =>
      root?.render(
        <PdfPreviewSurface
          fileId={fileId}
          page={page}
          scale={scale}
          onPageCountChange={onPageCountChange}
          onVisiblePageChange={onVisiblePageChange}
          {...callbacks}
        />,
      ),
    )
  render()
  await act(async () => {})
  const viewport = container.querySelector<HTMLElement>('[data-testid="pdf-preview"]')!
  const scroll = (top: number) =>
    act(() => {
      viewport.scrollTop = top
      viewport.dispatchEvent(new Event('scroll'))
    })
  return { container, viewport, render, scroll, onVisiblePageChange, onPageCountChange }
}

describe('PdfPreviewSurface', () => {
  it('keeps a centered loading status visible while downloading the PDF', async () => {
    mocks.get.mockReturnValueOnce(new Promise(() => {}))
    const view = await renderViewer()
    const loading = view.container.querySelector('[data-testid="pdf-loading"]')!
    expect(loading).not.toBeNull()
    expect(loading.getAttribute('role')).toBe('status')
    expect(loading.className).toContain('items-center')
    expect(loading.className).toContain('justify-center')
    expect(loading.textContent).toContain('Loading PDF')
    expect(view.container.querySelector('canvas')).toBeNull()
  })

  it('keeps the parsing message wrapper at viewport height', async () => {
    mocks.parsing = true
    const view = await renderViewer()
    const loading = view.container.querySelector('[data-testid="pdf-loading"]')!
    expect(loading.parentElement?.className).toBe('react-pdf__message')
    expect(loading.parentElement?.parentElement?.className).toContain(
      '[&>.react-pdf__message]:h-full',
    )
  })

  it('uses decorative page skeletons without repeated live announcements', async () => {
    await renderViewer()
    const firstPage = mocks.page.mock.calls.find(([props]) => props.pageNumber === 1)![0]
    act(() => root?.render(firstPage.loading))
    const skeleton = document.querySelector('[data-testid="pdf-page-loading"]')!
    expect(skeleton).not.toBeNull()
    expect(skeleton.getAttribute('aria-hidden')).toBe('true')
    expect(document.querySelector('[role="status"]')).toBeNull()
  })

  it('reports readiness only after the visible page renders and reports rendering errors', async () => {
    const onReady = vi.fn()
    const onError = vi.fn()
    await renderViewer({ onReady, onError })
    expect(onReady).not.toHaveBeenCalled()
    const firstPage = mocks.page.mock.calls.find(([props]) => props.pageNumber === 1)![0]
    act(() => firstPage.onRenderSuccess())
    act(() => firstPage.onRenderSuccess())
    expect(onReady).toHaveBeenCalledOnce()
    act(() => firstPage.onLoadError(new Error('Corrupt page')))
    expect(onError).toHaveBeenCalledOnce()
  })

  it('uses already-loaded resume bytes without requesting the file endpoint', async () => {
    await renderViewer({ data: new Blob(['Resume']) })
    expect(mocks.get).not.toHaveBeenCalled()
    expect(document.querySelector('canvas')).not.toBeNull()
  })
  it('renders only nearby pages in a thousand-page document and releases distant canvases', async () => {
    const view = await renderViewer()
    expect(view.onPageCountChange).toHaveBeenCalledWith(1000)
    expect(view.container.querySelectorAll('canvas')).toHaveLength(3)
    view.scroll((800 * Math.SQRT2 + 16) * 499 + 100)
    expect(view.onVisiblePageChange).toHaveBeenLastCalledWith(500)
    expect(view.container.querySelectorAll('canvas')).toHaveLength(5)
    expect(view.container.querySelector('[data-page="1"]')).toBeNull()
    expect(view.container.querySelector('[data-page="500"]')).not.toBeNull()
    view.render(500)
    expect(view.viewport.scrollTop).toBeCloseTo((800 * Math.SQRT2 + 16) * 499 + 100)
    expect(mocks.get).toHaveBeenCalledOnce()
    expect(mocks.page).toHaveBeenLastCalledWith(
      expect.objectContaining({
        renderTextLayer: true,
        renderAnnotationLayer: true,
        devicePixelRatio: 1,
      }),
    )
  })

  it('scrolls to requested pages and preserves that reading position on zoom and resize', async () => {
    const view = await renderViewer()
    view.render(20)
    expect(view.viewport.scrollTop).toBeCloseTo((800 * Math.SQRT2 + 16) * 19)
    view.scroll(view.viewport.scrollTop + 200)
    view.render(20, 1.2)
    expect(view.viewport.scrollTop).toBeCloseTo((960 * Math.SQRT2 + 16) * 19 + 240)
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(900)
    act(() => resize?.())
    expect(view.viewport.scrollTop).toBeCloseTo((1080 * Math.SQRT2 + 16) * 19 + 270)
    expect(mocks.get).toHaveBeenCalledOnce()
  })

  it('retains its canvas during parent updates and resets geometry for a different file', async () => {
    const view = await renderViewer()
    expect(view.viewport.className).toContain('[scrollbar-gutter:stable]')
    const canvas = view.container.querySelector('[data-page="1"]')
    view.scroll(500)
    view.render()
    expect(view.container.querySelector('[data-page="1"]')).toBe(canvas)
    expect(view.viewport.scrollTop).toBe(500)
    view.render(1, 1, 'pdf-2')
    await act(async () => {})
    expect(mocks.get).toHaveBeenCalledTimes(2)
    expect(view.viewport.scrollTop).toBe(0)
  })

  it('shows a failure when the document cannot be downloaded', async () => {
    mocks.get.mockRejectedValueOnce(new Error('Unavailable'))
    const view = await renderViewer()
    expect(view.container.textContent).toContain('Could not load this PDF')
    expect(view.container.querySelector('canvas')).toBeNull()
  })

  it('anchors zoom using the reading position before the browser clamps a shrinking stack', async () => {
    const view = await renderViewer()
    view.render(990)
    const previousTop = view.viewport.scrollTop
    let top = previousTop
    Object.defineProperty(view.viewport, 'scrollTop', {
      configurable: true,
      get: () =>
        Math.min(
          top,
          Number(
            view.container
              .querySelector<HTMLElement>('[data-testid="pdf-page-stack"]')!
              .style.height.replace('px', ''),
          ) - 700,
        ),
      set: (value: number) => {
        top = value
      },
    })
    view.render(990, 0.6)
    expect(view.viewport.scrollTop).toBeCloseTo((480 * Math.SQRT2 + 16) * 989)
  })
})
