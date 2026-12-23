import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { ComposerPicker } from './composer-picker'

vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: (select: (state: unknown) => unknown) => select({ user: { id: 'self' } }),
}))
vi.mock('@/shared/components/user-avatar', () => ({ UserAvatar: () => null }))
vi.mock('./use-picker-data', () => ({
  useFilesPicker: () => ({}),
  useDocsPicker: () => ({}),
  useBlockersPicker: () => ({}),
  useTasksPicker: () => ({}),
}))

const members = [
  ['micah', 'Micah', 'Quinn'],
  ['uri', 'Uri', 'Nash'],
  ['john', 'John', 'Bell Avery'],
  ['harper', 'Harper', 'Stone'],
  ['alex', 'Alex', 'Harper'],
  ['hugo', 'Hugo', 'Alex'],
  ['self', 'Robin', 'Stone'],
].map(([id, firstName, lastName]) => ({ user: { id, firstName, lastName, avatarUrl: null } }))

function results(query: string, isDm = false) {
  const html = renderToStaticMarkup(
    <ComposerPicker
      members={members}
      tab="people"
      query={query}
      isDm={isDm}
      onTabChange={vi.fn()}
      onSelect={vi.fn()}
      onClose={vi.fn()}
    />,
  )
  return [...html.matchAll(/<button\b[^>]*>(.*?)<\/button>/g)]
    .slice(5)
    .map((match) => match[1].replace(/<[^>]*>/g, ''))
}

describe('people mention search', () => {
  it('ranks name prefixes above surname prefixes, substrings, and special mentions', () => {
    expect(results('h')).toEqual([
      'Harper Stone',
      'Hugo Alex',
      'Alex Harper',
      'Micah Quinn',
      'Uri Nash',
      'John Bell Avery',
      '@hereNotify members who are online right now',
    ])
  })

  it('ranks prefixes case-insensitively as the query narrows in a DM', () => {
    expect(results('HaRP', true)).toEqual(['Harper Stone', 'Alex Harper'])
  })

  it('preserves the default order and special mentions before typing a query', () => {
    expect(results('')).toEqual([
      '@everyoneNotify all members of this conversation',
      '@hereNotify members who are online right now',
      'Micah Quinn',
      'Uri Nash',
      'John Bell Avery',
      'Harper Stone',
      'Alex Harper',
      'Hugo Alex',
    ])
  })
})
