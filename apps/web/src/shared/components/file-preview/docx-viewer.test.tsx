// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DocxViewer } from './docx-viewer'
import {
  DOCX_MIME_TYPE,
  MAX_DOCX_AUTO_PREVIEW_BYTES,
  MAX_DOCX_PREVIEW_BYTES,
  type PreviewFile,
} from './file-preview-types'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const { apiGetMock, renderAsyncMock } = vi.hoisted(() => ({
  apiGetMock: vi.fn(),
  renderAsyncMock: vi.fn(),
}))

vi.mock('docx-preview', () => ({ renderAsync: renderAsyncMock }))
vi.mock('@/shared/lib/api', () => ({ api: { get: apiGetMock } }))

const roots: Root[] = []
const file: PreviewFile = {
  fileId: 'file-1',
  fileName: 'Brief.docx',
  fileSize: 2048,
  mimeType: DOCX_MIME_TYPE,
  url: 'https://files.example/brief.docx',
}

beforeEach(() => {
  renderAsyncMock.mockResolvedValue(undefined)
  apiGetMock.mockResolvedValue(successApiResponse(new ArrayBuffer(16)))
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(successResponse(new ArrayBuffer(16))))
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('DocxViewer', () => {
  it('keeps rendered pages and scroll position when the same file object is recreated', async () => {
    const view = renderViewer(file)
    await vi.waitFor(() => expect(renderAsyncMock).toHaveBeenCalledOnce())
    await vi.waitFor(() => expect(view.container.textContent).not.toContain('Loading document'))
    const host = view.container.querySelector('[data-testid="docx-page-host"]')!
    const page = host.firstChild
    const canvas = view.container.querySelector<HTMLElement>('[data-testid="docx-canvas"]')!
    canvas.scrollTop = 600

    view.render({ ...file })
    await act(async () => {})

    expect(apiGetMock).toHaveBeenCalledOnce()
    expect(renderAsyncMock).toHaveBeenCalledOnce()
    expect(host.firstChild).toBe(page)
    expect(canvas.scrollTop).toBe(600)
    expect(view.container.textContent).not.toContain('Loading document')
  })

  it('fetches and renders a DOCX into scoped containers', async () => {
    const { container } = renderViewer(file)

    expect(container.textContent).toContain('Loading document')
    await vi.waitFor(() => expect(renderAsyncMock).toHaveBeenCalledOnce())

    expect(apiGetMock).toHaveBeenCalledWith(
      '/files/file-1/content',
      expect.objectContaining({
        responseType: 'arraybuffer',
        signal: expect.any(AbortSignal),
      }),
    )
    expect(fetch).not.toHaveBeenCalled()
    expect(renderAsyncMock).toHaveBeenCalledWith(
      expect.any(ArrayBuffer),
      expect.any(HTMLDivElement),
      expect.any(HTMLDivElement),
      expect.objectContaining({
        className: 'agency-docx',
        inWrapper: true,
        breakPages: true,
      }),
    )
    await vi.waitFor(() => expect(container.textContent).not.toContain('Loading document'))
  })

  it('uses a full-width neutral canvas for native-size Word pages', async () => {
    const { container } = renderViewer(file)

    await vi.waitFor(() => expect(renderAsyncMock).toHaveBeenCalledOnce())
    await vi.waitFor(() => expect(container.textContent).not.toContain('Loading document'))

    const canvas = container.querySelector('[data-testid="docx-canvas"]')
    const pageHost = container.querySelector('[data-testid="docx-page-host"]')
    const pageHostClasses = pageHost?.className.split(/\s+/)

    expect(canvas?.className).toContain('w-full')
    expect(canvas?.className).toContain('bg-[#e5e5e5]')
    expect(pageHostClasses).toContain('w-full')
    expect(pageHostClasses).not.toContain('w-fit')
    expect(pageHostClasses).not.toContain('bg-white')
    expect(pageHostClasses).toContain('[&_.agency-docx-wrapper]:!bg-[#e5e5e5]')
  })

  it('reports when a local document is ready for review', async () => {
    const onReady = vi.fn()
    renderViewer({ ...file, isLocal: true, url: 'blob:resume' }, undefined, {
      onReady,
    })

    await vi.waitFor(() => expect(onReady).toHaveBeenCalledOnce())
  })

  it('reports a rendering failure so confirmation can stay disabled', async () => {
    const onError = vi.fn()
    renderAsyncMock.mockRejectedValueOnce(new Error('corrupt package'))
    renderViewer({ ...file, isLocal: true, url: 'blob:resume' }, undefined, {
      onError,
    })

    await vi.waitFor(() => expect(onError).toHaveBeenCalledOnce())
  })

  it('renders a 37 MB document after the user accepts the memory warning', async () => {
    const { container } = renderViewer({ ...file, fileSize: 37 * 1024 * 1024 })

    expect(container.textContent).toContain('may use more memory')
    expect(apiGetMock).not.toHaveBeenCalled()

    clickButton(container, 'Preview anyway')

    await vi.waitFor(() => expect(renderAsyncMock).toHaveBeenCalledOnce())
    expect(apiGetMock).toHaveBeenCalledOnce()
  })

  it('treats a large-document prompt as pending consent instead of an error', () => {
    const onError = vi.fn()
    renderViewer({ ...file, fileSize: 37 * 1024 * 1024 }, undefined, { onError })

    expect(onError).not.toHaveBeenCalled()
  })

  it('announces when a large document needs confirmation', () => {
    const { container } = renderViewer({ ...file, fileSize: 37 * 1024 * 1024 })

    expect(container.querySelector('[role="status"]')?.textContent).toContain('may use more memory')
  })

  it('does not offer to preview a file above the hard size limit', () => {
    const onDownload = vi.fn()
    const { container } = renderViewer(
      { ...file, fileSize: MAX_DOCX_PREVIEW_BYTES + 1 },
      onDownload,
    )

    expect(container.textContent).toContain('too large to preview')
    expect(container.textContent).not.toContain('Preview anyway')
    expect(fetch).not.toHaveBeenCalled()
    clickButton(container, 'Download')
    expect(onDownload).toHaveBeenCalledOnce()
  })

  it('rejects an oversized Content-Length before reading the body', async () => {
    apiGetMock.mockResolvedValue(
      successApiResponse(new ArrayBuffer(16), String(MAX_DOCX_PREVIEW_BYTES + 1)),
    )

    const { container } = renderViewer({ ...file, fileSize: undefined })

    await vi.waitFor(() => expect(container.textContent).toContain('too large to preview'))
    expect(renderAsyncMock).not.toHaveBeenCalled()
  })

  it('rejects an oversized buffer when Content-Length is unavailable', async () => {
    apiGetMock.mockResolvedValue(successApiResponse(new ArrayBuffer(MAX_DOCX_PREVIEW_BYTES + 1)))

    const { container } = renderViewer({ ...file, fileSize: undefined })

    await vi.waitFor(() => expect(container.textContent).toContain('too large to preview'))
    expect(renderAsyncMock).not.toHaveBeenCalled()
  })

  it('asks before rendering an unexpectedly large document', async () => {
    apiGetMock.mockResolvedValue(
      successApiResponse(new ArrayBuffer(16), String(MAX_DOCX_AUTO_PREVIEW_BYTES + 1)),
    )
    const { container } = renderViewer({ ...file, fileSize: undefined })

    await vi.waitFor(() => expect(container.textContent).toContain('may use more memory'))
    expect(renderAsyncMock).not.toHaveBeenCalled()

    clickButton(container, 'Preview anyway')

    await vi.waitFor(() => expect(renderAsyncMock).toHaveBeenCalledOnce())
    expect(apiGetMock).toHaveBeenCalledTimes(2)
  })

  it('shows an error and retries the document request', async () => {
    apiGetMock
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(successApiResponse(new ArrayBuffer(16)))
    const onDownload = vi.fn()
    const { container } = renderViewer(file, onDownload)

    await vi.waitFor(() => expect(container.textContent).toContain('Could not load this document'))
    clickButton(container, 'Download')
    expect(onDownload).toHaveBeenCalledOnce()
    clickButton(container, 'Retry')

    await vi.waitFor(() => expect(renderAsyncMock).toHaveBeenCalledOnce())
    expect(apiGetMock).toHaveBeenCalledTimes(2)
  })

  it('shows an error when the DOCX renderer rejects the package', async () => {
    renderAsyncMock.mockRejectedValueOnce(new Error('corrupt package'))
    const { container } = renderViewer(file)

    await vi.waitFor(() => expect(container.textContent).toContain('Could not load this document'))
  })

  it('aborts an active request when unmounted', () => {
    let signal: AbortSignal | undefined
    apiGetMock.mockImplementation((_url, config) => {
      signal = config?.signal as AbortSignal
      return new Promise(() => {})
    })
    const { root } = renderViewer(file)

    expect(signal?.aborted).toBe(false)
    act(() => root.unmount())
    roots.splice(roots.indexOf(root), 1)

    expect(signal?.aborted).toBe(true)
  })

  it('fetches a local composer DOCX from its blob URL', async () => {
    const localFile = { ...file, isLocal: true, url: 'blob:local-docx' }

    renderViewer(localFile)

    await vi.waitFor(() => expect(renderAsyncMock).toHaveBeenCalledOnce())
    expect(fetch).toHaveBeenCalledWith(
      'blob:local-docx',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
    expect(apiGetMock).not.toHaveBeenCalled()
  })

  it('ignores stale rendering after changing files', async () => {
    let finishFirstRender: (() => void) | undefined
    renderAsyncMock
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            finishFirstRender = resolve
          }),
      )
      .mockResolvedValueOnce(undefined)
    const view = renderViewer(file)
    await vi.waitFor(() => expect(renderAsyncMock).toHaveBeenCalledOnce())

    view.render({ ...file, fileId: 'file-2', url: 'https://files.example/second.docx' })
    await vi.waitFor(() => expect(renderAsyncMock).toHaveBeenCalledTimes(2))
    act(() => finishFirstRender?.())

    await vi.waitFor(() => expect(view.container.textContent).not.toContain('Loading document'))
    expect(view.container.textContent).not.toContain('Could not load this document')
  })
})

function successResponse(buffer: ArrayBuffer): Response {
  return {
    ok: true,
    headers: new Headers(),
    arrayBuffer: vi.fn().mockResolvedValue(buffer),
  } as unknown as Response
}

function successApiResponse(buffer: ArrayBuffer, contentLength?: string) {
  return {
    data: buffer,
    headers: contentLength ? { 'content-length': contentLength } : {},
  }
}

function renderViewer(
  value: PreviewFile,
  onDownload?: () => void,
  callbacks: { onReady?: () => void; onError?: () => void } = {},
) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const render = (next: PreviewFile) => {
    act(() => root.render(<DocxViewer file={next} onDownload={onDownload} {...callbacks} />))
  }
  render(value)
  return { container, root, render }
}

function clickButton(container: HTMLElement, label: string) {
  const button = [...container.querySelectorAll('button')].find(
    (candidate) => candidate.textContent === label,
  )
  expect(button).toBeDefined()
  act(() => button?.click())
}
