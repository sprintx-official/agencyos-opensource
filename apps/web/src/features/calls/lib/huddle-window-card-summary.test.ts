import { describe, expect, it } from 'vitest'
import { getHuddleWindowCardSummary } from './huddle-window-card-summary'
import type { HuddleWindowCallState } from '../store/huddle-store'

function call(partial: Partial<HuddleWindowCallState> = {}): HuddleWindowCallState {
  return { micOn: true, camOn: false, screenOn: false, people: [], ringing: [], ...partial }
}

describe('getHuddleWindowCardSummary', () => {
  it('falls back to a plain huddle card when the call window sent no details', () => {
    expect(getHuddleWindowCardSummary(undefined)).toEqual({
      title: 'Huddle',
      status: null,
      avatar: null,
      speaking: false,
    })
  })

  it('shows the other person and marks the user muted', () => {
    const summary = getHuddleWindowCardSummary(
      call({ micOn: false, people: [{ id: 'u2', name: 'Henry Brooks', speaking: true }] }),
    )
    expect(summary.title).toBe('Henry Brooks')
    expect(summary.status).toBe('Muted')
    expect(summary.avatar?.id).toBe('u2')
    expect(summary.speaking).toBe(true)
  })

  it('shows ringing people before anyone joins', () => {
    const summary = getHuddleWindowCardSummary(
      call({ ringing: [{ id: 'u3', name: 'Zane', avatarUrl: 'z.png' }] }),
    )
    expect(summary.title).toBe('Zane')
    expect(summary.status).toBe('Ringing…')
    expect(summary.avatar?.avatarUrl).toBe('z.png')
  })

  it('shortens long group titles and counts extra people', () => {
    const summary = getHuddleWindowCardSummary(
      call({
        people: [
          { id: 'a', name: 'Ali Kerr' },
          { id: 'b', name: 'Sara Malik' },
          { id: 'c', name: 'Omar' },
          { id: 'd', name: 'Hina' },
        ],
      }),
    )
    expect(summary.title).toBe('Ali, Sara +2')
    expect(summary.status).toBeNull()
  })

  it('says it is waiting when nobody else is in the call', () => {
    expect(getHuddleWindowCardSummary(call({ micOn: false })).status).toBe(
      'Waiting for others · Muted',
    )
  })
})
