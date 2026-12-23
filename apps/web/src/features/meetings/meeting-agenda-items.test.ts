import { describe, expect, it } from 'vitest'
import { parseMeetingAgenda, serializeMeetingAgenda } from './meeting-agenda-items'

describe('meeting agenda checklist storage', () => {
  it('serializes agenda items as portable markdown checkboxes', () => {
    expect(
      serializeMeetingAgenda([
        { id: 'one', text: 'Review pipeline', completed: false },
        { id: 'two', text: 'Confirm owners', completed: true },
      ]),
    ).toBe('- [ ] Review pipeline\n- [x] Confirm owners')
  })

  it('reads existing freeform agenda text as one unchecked item', () => {
    expect(parseMeetingAgenda('Discuss launch risks.')).toEqual([
      { id: 'agenda-0', text: 'Discuss launch risks.', completed: false },
    ])
  })

  it('restores checkbox completion from saved agenda text', () => {
    expect(parseMeetingAgenda('- [ ] Review pipeline\n- [x] Confirm owners')).toEqual([
      { id: 'agenda-0', text: 'Review pipeline', completed: false },
      { id: 'agenda-1', text: 'Confirm owners', completed: true },
    ])
  })

  it('does not let an empty draft change completion on later items', () => {
    expect(
      serializeMeetingAgenda([
        { id: 'one', text: '', completed: false },
        { id: 'two', text: 'Confirm owners', completed: true },
      ]),
    ).toBe('- [x] Confirm owners')
  })
})
