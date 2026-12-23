// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ProjectMemberInfo } from '@agencyos/types'
import { useAuthStore } from '@/shared/lib/auth'
import { ProjectMemberRow } from './project-member-row'

const mocks = vi.hoisted(() => ({
  delete: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}))

vi.mock('@/shared/lib/api', () => ({
  api: { delete: mocks.delete },
  extractErrorMessage: (_error: unknown, fallback: string) => fallback,
}))

vi.mock('sonner', () => ({
  toast: { success: mocks.success, error: mocks.error },
}))

vi.mock('@/shared/components/user-avatar', () => ({
  UserAvatar: ({ name }: { name: string }) => <span>{name}</span>,
}))

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  useAuthStore.setState({ user: null })
  vi.clearAllMocks()
})

const member: ProjectMemberInfo = {
  id: 'member-1',
  projectId: 'project-1',
  userId: 'user-1',
  role: 'LEAD_BUILDER',
  assignedAt: '2026-08-19T10:00:00.000Z',
  assignedById: 'owner-1',
  user: {
    id: 'user-1',
    firstName: 'Adler',
    lastName: 'Kerr',
    email: 'adler@example.com',
    avatarUrl: null,
  },
}

function renderRow(canManage: boolean) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  act(() => {
    root.render(
      <QueryClientProvider client={queryClient}>
        <ProjectMemberRow projectId="project-1" member={member} canManage={canManage} />
      </QueryClientProvider>,
    )
  })

  return container
}

function buttonNamed(name: string) {
  return [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (button) => button.textContent?.trim() === name,
  )
}

describe('ProjectMemberRow removal controls', () => {
  it('shows management controls only to authorized users', () => {
    const readOnly = renderRow(false)
    expect(readOnly.querySelector('[aria-label="Manage Adler Kerr"]')).toBeNull()

    const manageable = renderRow(true)
    expect(manageable.querySelector('[aria-label="Manage Adler Kerr"]')).not.toBeNull()
  })

  it('opens the removal menu from both the visible trigger and right-click', () => {
    const container = renderRow(true)
    const trigger = container.querySelector<HTMLButtonElement>('[aria-label="Manage Adler Kerr"]')

    act(() => trigger?.click())
    expect(document.body.textContent).toContain('Remove from project')

    act(() => document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })))
    expect(document.body.textContent).not.toContain('Remove from project')

    const row = container.querySelector<HTMLElement>('[data-project-member-id="member-1"]')
    act(() =>
      row?.dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, clientX: 120, clientY: 80 }),
      ),
    )
    expect(document.body.textContent).toContain('Remove from project')
  })

  it('confirms before deleting the project membership', async () => {
    mocks.delete.mockResolvedValue(undefined)
    const container = renderRow(true)
    const trigger = container.querySelector<HTMLButtonElement>('[aria-label="Manage Adler Kerr"]')

    act(() => trigger?.click())
    act(() => buttonNamed('Remove from project')?.click())
    expect(document.body.textContent).toContain('Remove Adler Kerr?')

    act(() => buttonNamed('Cancel')?.click())
    expect(document.body.textContent).toContain('Remove from project')

    act(() => buttonNamed('Remove from project')?.click())
    await act(async () => {
      buttonNamed('Remove')?.click()
      await Promise.resolve()
    })

    expect(mocks.delete).toHaveBeenCalledWith('/projects/project-1/members/member-1')
  })

  it('does not allow removing your own membership', () => {
    useAuthStore.setState({
      user: {
        id: 'user-1',
        email: 'adler@example.com',
        firstName: 'Adler',
        lastName: 'Kerr',
        avatarUrl: null,
        role: 'BUILDER',
      },
    })

    const container = renderRow(true)
    expect(container.querySelector('[aria-label="Manage Adler Kerr"]')).toBeNull()

    const row = container.querySelector<HTMLElement>('[data-project-member-id="member-1"]')
    act(() =>
      row?.dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, clientX: 120, clientY: 80 }),
      ),
    )
    expect(document.body.textContent).not.toContain('Remove from project')
  })
})
