// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ProjectPhotoButton } from './project-photo-button'

const mocks = vi.hoisted(() => ({ post: vi.fn(), del: vi.fn() }))

vi.mock('@/shared/lib/api', () => ({ api: { post: mocks.post, delete: mocks.del } }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.clearAllMocks()
})

function render(canChange: boolean, avatarUrl: string | null) {
  mocks.del.mockResolvedValue({ data: { data: { id: 'p1', avatarUrl: null } } })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() =>
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <ProjectPhotoButton project={{ id: 'p1', avatarUrl }} canChange={canChange}>
          <span>AP</span>
        </ProjectPhotoButton>
      </QueryClientProvider>,
    ),
  )
  return container
}

const menuItem = (label: string) =>
  Array.from(document.querySelectorAll('[role="menuitem"]')).find(
    (item) => item.textContent === label,
  ) as HTMLButtonElement | undefined

describe('ProjectPhotoButton', () => {
  it('renders just the tile for people who cannot change the photo', () => {
    const container = render(false, null)

    expect(container.textContent).toBe('AP')
    expect(container.querySelector('button')).toBeNull()
    expect(container.querySelector('input[type="file"]')).toBeNull()
  })

  it('offers change and remove on right-click when a photo is set', async () => {
    const container = render(true, 'https://p')
    const tile = container.querySelector('button[aria-label="Change project photo"]')!

    act(() => {
      tile.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 10, clientY: 10 }))
    })
    expect(menuItem('Change photo')).toBeDefined()
    await act(async () => menuItem('Remove photo')!.click())

    expect(mocks.del).toHaveBeenCalledWith('/projects/p1/avatar')
  })

  it('leaves remove out of the menu when there is no photo', () => {
    const container = render(true, null)
    const tile = container.querySelector('button[aria-label="Change project photo"]')!

    act(() => {
      tile.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 10, clientY: 10 }))
    })

    expect(menuItem('Change photo')).toBeDefined()
    expect(menuItem('Remove photo')).toBeUndefined()
  })
})
