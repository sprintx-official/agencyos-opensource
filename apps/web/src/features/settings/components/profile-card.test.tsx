// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it } from 'vitest'
import type { AuthUser } from '@agencyos/types'
import { useAuthStore } from '@/shared/lib/auth'
import { ProfileCard } from './profile-card'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  useAuthStore.setState({ user: null })
})

function badgeFor(accessRole: AuthUser['accessRole']) {
  useAuthStore.setState({
    user: {
      id: 'user-1',
      firstName: 'Ben',
      lastName: 'Carter',
      role: 'BUILDER',
      accessRole,
    } as AuthUser,
  })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() =>
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <ProfileCard profile={{ firstName: 'Ben', lastName: 'Carter' }} />
      </QueryClientProvider>,
    ),
  )
  return container.querySelector('h2 + span')?.textContent
}

describe('ProfileCard role badge', () => {
  it('shows the custom role name', () => {
    expect(badgeFor({ id: 'role-1', name: 'Project Viewer', modules: { projects: 'VIEW' } })).toBe(
      'Project Viewer',
    )
  })

  it('shows the built-in role when there is no custom one', () => {
    expect(badgeFor(null)).toBe('Builder')
  })
})
