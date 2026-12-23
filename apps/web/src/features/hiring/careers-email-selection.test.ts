import { describe, expect, it } from 'vitest'
import {
  pruneCareersEmailSelection,
  retainFailedCareersEmailSelections,
  toggleAllCareersEmailSelection,
  toggleCareersEmailSelection,
} from './careers-email-selection'

describe('careers email selection', () => {
  it('toggles one message without mutating the prior set', () => {
    const original = new Set(['message-1'])

    expect([...toggleCareersEmailSelection(original, 'message-2')]).toEqual([
      'message-1',
      'message-2',
    ])
    expect([...toggleCareersEmailSelection(original, 'message-1')]).toEqual([])
    expect([...original]).toEqual(['message-1'])
  })

  it('selects or clears all visible messages without changing hidden selections', () => {
    const selected = new Set(['hidden'])
    const all = toggleAllCareersEmailSelection(selected, ['message-1', 'message-2'])

    expect([...all]).toEqual(['hidden', 'message-1', 'message-2'])
    expect([...toggleAllCareersEmailSelection(all, ['message-1', 'message-2'])]).toEqual(['hidden'])
  })

  it('prunes selections removed by a mailbox refresh', () => {
    expect([
      ...pruneCareersEmailSelection(new Set(['message-1', 'message-2']), [
        'message-2',
        'message-3',
      ]),
    ]).toEqual(['message-2'])
  })

  it('retains only selected rows that failed bulk creation', () => {
    const retained = retainFailedCareersEmailSelections(
      new Set(['created', 'failed', 'not-returned']),
      [
        { messageId: 'created', status: 'CREATED', candidateId: 'candidate-1' },
        { messageId: 'failed', status: 'FAILED', code: 'NOT_FOUND', message: 'Missing' },
      ],
    )

    expect([...retained]).toEqual(['failed'])
  })
})
