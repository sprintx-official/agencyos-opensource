// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { ShareDialog } from './share-dialog'
import type { ShareCandidate } from './share-dialog-types'
import {
  candidateRows,
  candidates,
  levels,
  noop,
  panel,
  people,
  pickLevel,
  render,
  removeDialogs,
  restorePopoverApi,
  stubPopoverApi,
  toggle,
} from './share-dialog-test-utils'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeAll(stubPopoverApi)
afterAll(restorePopoverApi)
afterEach(removeDialogs)

describe('ShareDialog access', () => {
  it('hides search and locks every toggle when read-only', () => {
    const onRemove = vi.fn()
    const { unmount } = render(
      <ShareDialog
        open
        readOnly
        onClose={noop}
        title="Share"
        people={[people[0]]}
        candidates={candidates}
        onAdd={noop}
        onRemove={onRemove}
      />,
    )
    expect(panel()?.querySelector('input[aria-label="Search people"]')).toBeNull()
    const member = toggle('Remove Henry Brooks')
    expect(member?.getAttribute('aria-disabled')).toBe('true')
    expect(member?.getAttribute('title')).toBe('Only member managers can change access')
    act(() => member?.click())
    expect(onRemove).not.toHaveBeenCalled()
    unmount()
  })

  it('lists admins with implicit access as locked, even when not members', () => {
    const onRemove = vi.fn()
    const admin: ShareCandidate = {
      id: 'u7',
      firstName: 'Ayesha',
      lastName: 'Admin',
      badge: 'Admin',
      implicitAccess: 'Owner · has access to every project',
    }
    const { unmount } = render(
      <ShareDialog
        open
        onClose={noop}
        title="Share"
        people={[people[0]]}
        candidates={[...candidates, admin]}
        onAdd={noop}
        onRemove={onRemove}
      />,
    )
    expect(candidateRows()).toHaveLength(2)
    expect(panel()?.textContent).toContain('Admin')
    const locked = toggle('Remove Ayesha Admin')
    expect(locked?.getAttribute('aria-checked')).toBe('true')
    expect(locked?.getAttribute('aria-disabled')).toBe('true')
    act(() => locked?.click())
    expect(onRemove).not.toHaveBeenCalled()
    unmount()
  })

  it('adds an implicit-access admin as a member when a role is picked', () => {
    const onAdd = vi.fn()
    const admin: ShareCandidate = {
      id: 'u7',
      firstName: 'Ayesha',
      lastName: 'Admin',
      implicitAccess: 'Owner · has access to every project',
    }
    const { unmount } = render(
      <ShareDialog
        open
        onClose={noop}
        title="Share"
        people={[]}
        levels={levels}
        candidates={[admin]}
        onAdd={onAdd}
        onRemove={noop}
      />,
    )
    pickLevel('Ayesha Admin', 'Edit')
    expect(onAdd).toHaveBeenCalledWith('u7', 'EDIT')
    unmount()
  })

  it('shares with every missing project member when the team toggle is turned on', () => {
    const onShareAll = vi.fn().mockResolvedValue(undefined)
    const { unmount } = render(
      <ShareDialog
        open
        onClose={noop}
        title="Share"
        people={[people[0]]}
        candidates={candidates}
        onAdd={noop}
        onRemove={noop}
        team={{ name: 'Apollo', memberIds: ['u1', 'u3'], onShareAll }}
      />,
    )
    const teamToggle = toggle('Share with Apollo')
    expect(teamToggle?.getAttribute('aria-checked')).toBe('false')
    act(() => teamToggle?.click())
    expect(onShareAll).toHaveBeenCalledWith(['u3'])
    expect(toggle('Unshare with Apollo')?.getAttribute('aria-checked')).toBe('true')
    unmount()
  })

  it('removes project members except locked ones when the team toggle is turned off', () => {
    const onRemove = vi.fn()
    const { unmount } = render(
      <ShareDialog
        open
        onClose={noop}
        title="Share"
        people={people}
        candidates={candidates}
        onAdd={noop}
        onRemove={onRemove}
        team={{ name: 'Apollo', memberIds: ['u1', 'u6'], onShareAll: noop }}
      />,
    )
    act(() => toggle('Unshare with Apollo')?.click())
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(onRemove).toHaveBeenCalledWith('u1')
    unmount()
  })

  it('flips a project-wide sharing flag and shows members as having access through it', () => {
    const onToggleShared = vi.fn().mockResolvedValue(undefined)
    const { unmount } = render(
      <ShareDialog
        open
        onClose={noop}
        title="Share"
        people={[]}
        candidates={candidates}
        onAdd={noop}
        onRemove={noop}
        team={{
          name: 'Apollo',
          memberIds: ['u3'],
          shared: false,
          sharedAccessLabel: 'View access through the project',
          onToggleShared,
        }}
      />,
    )
    act(() => toggle('Share with Apollo')?.click())
    expect(onToggleShared).toHaveBeenCalledWith(true)
    const member = toggle('Remove Zara Kerr')
    expect(member?.getAttribute('aria-checked')).toBe('true')
    expect(member?.getAttribute('aria-disabled')).toBe('true')
    unmount()
  })
})
