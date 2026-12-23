import { describe, expect, it } from 'vitest'
import { selectHuddleRailTab } from './huddle-rail-state'

describe('selectHuddleRailTab', () => {
  it('replaces the current rail with the newly selected rail', () => {
    expect(selectHuddleRailTab('workspace', 'thread')).toBe('thread')
  })

  it('closes the selected rail when selected again', () => {
    expect(selectHuddleRailTab('people', 'people')).toBeNull()
  })
})
