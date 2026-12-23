import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  copyImageToClipboard,
  copyImageWithFeedback,
  convertImageToPng,
} from './copy-image-to-clipboard'

const apiMock = vi.hoisted(() => ({ get: vi.fn() }))

vi.mock('@/shared/lib/api', () => ({ api: apiMock }))

class ClipboardItemStub {
  readonly data: Record<string, Blob | Promise<Blob>>

  constructor(data: Record<string, Blob | Promise<Blob>>) {
    this.data = data
  }
}

afterEach(() => {
  apiMock.get.mockReset()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('copyImageToClipboard', () => {
  it('writes an authenticated file PNG to the clipboard without fetching its signed URL', async () => {
    const image = new Blob(['png'], { type: 'image/png' })
    const write = vi.fn().mockResolvedValue(undefined)
    let resolveRequest!: (value: { data: Blob }) => void
    apiMock.get.mockReturnValue(
      new Promise<{ data: Blob }>((resolve) => {
        resolveRequest = resolve
      }),
    )
    vi.stubGlobal('navigator', { clipboard: { write } })
    vi.stubGlobal('ClipboardItem', ClipboardItemStub)

    const copyPromise = copyImageToClipboard('file-1')

    expect(write).toHaveBeenCalledOnce()
    expect(apiMock.get).toHaveBeenCalledWith('/files/file-1/content', { responseType: 'blob' })
    resolveRequest({ data: image })
    await copyPromise
    await expect((write.mock.calls[0][0][0] as ClipboardItemStub).data['image/png']).resolves.toBe(
      image,
    )
  })

  it('rejects when the authenticated image request fails', async () => {
    apiMock.get.mockRejectedValue(new Error('unavailable'))
    const write = vi.fn(async (items: ClipboardItemStub[]) => {
      await items[0].data['image/png']
    })
    vi.stubGlobal('navigator', { clipboard: { write } })
    vi.stubGlobal('ClipboardItem', ClipboardItemStub)

    await expect(copyImageToClipboard('missing-file')).rejects.toThrow('unavailable')
  })
})

describe('convertImageToPng', () => {
  it('converts a non-PNG image through a canvas', async () => {
    const output = new Blob(['png'], { type: 'image/png' })
    const drawImage = vi.fn()
    const canvas = {
      width: 0,
      height: 0,
      getContext: vi.fn().mockReturnValue({ drawImage }),
      toBlob: (callback: BlobCallback) => callback(output),
    }
    const image: { current: ImageStub | null } = { current: null }
    class ImageStub {
      naturalWidth = 640
      naturalHeight = 480
      src = ''
      decode = vi.fn().mockResolvedValue(undefined)

      constructor() {
        image.current = this
      }
    }
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:image')
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    vi.stubGlobal('Image', ImageStub)
    vi.stubGlobal('document', { createElement: vi.fn().mockReturnValue(canvas) })

    await expect(convertImageToPng(new Blob(['jpeg'], { type: 'image/jpeg' }))).resolves.toBe(
      output,
    )
    expect(createObjectURL).toHaveBeenCalledOnce()
    expect(image.current!.src).toBe('blob:image')
    expect(canvas.width).toBe(640)
    expect(canvas.height).toBe(480)
    expect(drawImage).toHaveBeenCalledWith(image.current!, 0, 0)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:image')
  })
})

describe('copyImageWithFeedback', () => {
  it('shows success feedback after copying', async () => {
    const copy = vi.fn().mockResolvedValue(undefined)
    const success = vi.fn()
    const error = vi.fn()

    await expect(copyImageWithFeedback('file-1', copy, success, error)).resolves.toBe(true)
    expect(success).toHaveBeenCalledWith('Image copied to clipboard')
    expect(error).not.toHaveBeenCalled()
  })

  it('shows failure feedback when copying fails', async () => {
    const copy = vi.fn().mockRejectedValue(new Error('denied'))
    const success = vi.fn()
    const error = vi.fn()

    await expect(copyImageWithFeedback('file-1', copy, success, error)).resolves.toBe(false)
    expect(error).toHaveBeenCalledWith('Could not copy image')
    expect(success).not.toHaveBeenCalled()
  })
})
