// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ConversationPhoto } from '../../api/photos'
import { ConversationPhotoRow } from './conversation-photo-row'

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  del: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}))

vi.mock('@/shared/lib/api', () => ({ api: { post: mocks.post, delete: mocks.del } }))
vi.mock('sonner', () => ({ toast: { success: mocks.success, error: mocks.error } }))

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.clearAllMocks()
})

const channelPhoto: ConversationPhoto = {
  kind: 'channel',
  targetId: 'c1',
  avatarUrl: null,
  canChange: true,
}

function render(photo: ConversationPhoto) {
  mocks.post.mockResolvedValue({ data: { data: { id: photo.targetId, avatarUrl: 'https://x' } } })
  mocks.del.mockResolvedValue({ data: { data: { id: photo.targetId, avatarUrl: null } } })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  act(() =>
    root.render(
      <QueryClientProvider client={client}>
        <ConversationPhotoRow photo={photo} />
      </QueryClientProvider>,
    ),
  )
  return container
}

const button = (container: HTMLElement, label: string) =>
  Array.from(container.querySelectorAll('button')).find((b) => b.textContent === label)

async function choose(container: HTMLElement, file: File) {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

const png = (bytes = 1024) => new File([new Uint8Array(bytes)], 'team.png', { type: 'image/png' })

describe('ConversationPhotoRow', () => {
  it('hides the photo controls from people who cannot change it', () => {
    const container = render({ ...channelPhoto, avatarUrl: 'https://p', canChange: false })

    expect(button(container, 'Change photo')).toBeUndefined()
    expect(button(container, 'Remove photo')).toBeUndefined()
    expect(container.querySelector('input[type="file"]')).toBeNull()
  })

  it('uploads a channel photo to the channel', async () => {
    const container = render(channelPhoto)
    const file = png()

    await choose(container, file)

    expect(mocks.post).toHaveBeenCalledWith('/channels/c1/avatar', expect.any(FormData))
    expect((mocks.post.mock.calls[0]![1] as FormData).get('avatar')).toBe(file)
  })

  it('uploads a project chat photo to the project', async () => {
    const container = render({ ...channelPhoto, kind: 'project', targetId: 'p1' })

    await choose(container, png())

    expect(mocks.post).toHaveBeenCalledWith('/projects/p1/avatar', expect.any(FormData))
  })

  it('offers removal only when a photo is set', async () => {
    expect(button(render(channelPhoto), 'Remove photo')).toBeUndefined()

    const container = render({ ...channelPhoto, avatarUrl: 'https://p' })
    await act(async () => button(container, 'Remove photo')!.click())

    expect(mocks.del).toHaveBeenCalledWith('/channels/c1/avatar')
  })

  it('refuses a file over 5 MB before uploading', async () => {
    const container = render(channelPhoto)

    await choose(container, png(5 * 1024 * 1024 + 1))

    expect(mocks.error).toHaveBeenCalledWith('Use a JPG, PNG or WebP image under 5 MB')
    expect(mocks.post).not.toHaveBeenCalled()
  })
})
