import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useComposerAttachmentsStore } from '../../lib/composer-attachments-store'
import { useComposerUploads } from './use-composer-uploads'

const post = vi.hoisted(() => vi.fn())
vi.mock('@/shared/lib/api', () => ({ api: { post }, extractErrorMessage: vi.fn() }))
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))

type Hook = ReturnType<typeof useComposerUploads>

function mount(scopeKey: string): Hook {
  let hook: Hook | undefined
  function Probe() {
    hook = useComposerUploads('/channels/a/upload', scopeKey)
    return null
  }
  renderToStaticMarkup(<Probe />)
  return hook!
}

function filesIn(scopeKey: string) {
  return useComposerAttachmentsStore.getState().byScope[scopeKey] ?? []
}

describe('useComposerUploads across chat switches', () => {
  beforeEach(() => {
    useComposerAttachmentsStore.setState({ byScope: {} })
    post.mockReset()
  })

  it('keeps an upload that finishes after the composer unmounted, scoped to its chat', async () => {
    let finish: (value: unknown) => void = () => {}
    post.mockReturnValue(new Promise((resolve) => (finish = resolve)))

    const upload = mount('chat-a:main').uploadFiles([
      new File(['img'], 'pasted.png', { type: 'image/png' }),
    ])

    expect(filesIn('chat-a:main')).toMatchObject([{ fileName: 'pasted.png', uploading: true }])
    expect(filesIn('chat-b:main')).toEqual([])

    finish({
      data: {
        data: { fileId: 'srv-1', fileName: 'pasted.png', fileSize: 3, mimeType: 'image/png' },
      },
    })
    await upload

    expect(filesIn('chat-a:main')).toEqual([
      { fileId: 'srv-1', fileName: 'pasted.png', fileSize: 3, mimeType: 'image/png' },
    ])
    expect(filesIn('chat-b:main')).toEqual([])

    mount('chat-b:main').clearPendingFiles()
    expect(filesIn('chat-a:main')).toHaveLength(1)

    mount('chat-a:main').clearPendingFiles()
    expect(filesIn('chat-a:main')).toEqual([])
  })
})
