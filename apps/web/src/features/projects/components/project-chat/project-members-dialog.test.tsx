// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { ProjectMembersDialog } from './project-members-dialog'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
}))

vi.mock('@/shared/lib/api', () => ({
  api: {
    get: mocks.get,
    delete: vi.fn(),
    post: vi.fn(),
  },
  extractErrorMessage: (_error: unknown, fallback: string) => fallback,
}))

vi.mock('@/shared/components/user-avatar', () => ({
  UserAvatar: ({ name }: { name: string }) => <span>{name}</span>,
}))

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const nativeMatches = Element.prototype.matches

beforeAll(() => {
  Element.prototype.matches = function matches(selector: string) {
    if (selector === ':popover-open') return this.hasAttribute('data-test-popover-open')
    return nativeMatches.call(this, selector)
  }
  HTMLElement.prototype.showPopover = function showPopover() {
    this.setAttribute('data-test-popover-open', '')
  }
  HTMLElement.prototype.hidePopover = function hidePopover() {
    this.removeAttribute('data-test-popover-open')
  }
})

afterAll(() => {
  Element.prototype.matches = nativeMatches
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.clearAllMocks()
})

async function renderDialog() {
  mocks.get.mockImplementation(async (url: string) => {
    if (url === '/projects/project-1/members') {
      return {
        data: {
          data: [
            {
              id: 'member-1',
              projectId: 'project-1',
              userId: 'user-1',
              role: 'LEAD_BUILDER',
              assignedAt: '2026-09-08T10:00:00.000Z',
              assignedById: 'owner-1',
              user: {
                id: 'user-1',
                firstName: 'Adler',
                lastName: 'Kerr',
                email: 'adler@example.com',
                avatarUrl: null,
              },
            },
          ],
        },
      }
    }
    if (url === '/users')
      return {
        data: {
          data: [
            {
              id: 'user-1',
              firstName: 'Adler',
              lastName: 'Kerr',
              email: 'adler@example.com',
              avatarUrl: null,
              status: 'ACTIVE',
              role: 'BUILDER',
            },
            {
              id: 'user-2',
              firstName: 'Sara',
              lastName: 'Ali',
              email: 'sara@example.com',
              avatarUrl: null,
              status: 'ACTIVE',
              role: 'BUILDER',
            },
          ],
        },
      }
    throw new Error(`Unexpected GET ${url}`)
  })

  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  await act(async () => {
    root.render(
      <QueryClientProvider client={queryClient}>
        <ProjectMembersDialog open projectId="project-1" onClose={vi.fn()} />
      </QueryClientProvider>,
    )
    await Promise.resolve()
  })
  for (let index = 0; index < 3; index += 1) {
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)))
  }
  return container
}

describe('ProjectMembersDialog', () => {
  it('lists current project members with removal controls', async () => {
    await renderDialog()

    expect(document.body.textContent).toContain('Adler Kerr')
    expect(document.body.querySelector('[aria-label="Remove Adler Kerr"]')).not.toBeNull()
    expect(mocks.get).toHaveBeenCalledWith('/projects/project-1/members')
  })

  it('shows members by default and workspace people when searching', async () => {
    await renderDialog()

    expect(mocks.get).toHaveBeenCalledWith('/users')
    expect(document.body.querySelectorAll('[data-candidate-row]')).toHaveLength(1)
    expect(document.body.querySelector('[aria-label="Remove Adler Kerr"]')).not.toBeNull()

    const input = document.body.querySelector(
      'input[aria-label="Search people"]',
    ) as HTMLInputElement
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(input, 'sara')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(document.body.querySelector('[aria-label="Add Sara Ali"]')).not.toBeNull()
  })
})
