import { describe, expect, it } from 'vitest'
import {
  careersEmailRowsMatch,
  groupCareersEmailRows,
  normalizeCareersEmailSubject,
  type CareersEmailDedupRow,
} from './careers-email-dedup'

function row(
  messageId: string,
  receivedAt: string,
  changes: Partial<CareersEmailDedupRow> = {},
): CareersEmailDedupRow {
  return {
    messageId,
    senderEmail: `${messageId}@example.com`,
    subject: `Application ${messageId}`,
    receivedAt: `${receivedAt}T12:00:00.000Z`,
    cvFileName: `${messageId}.pdf`,
    cvSize: 100,
    ...changes,
  }
}

describe('careers email duplicate grouping', () => {
  it('normalizes reply prefixes, casing, and whitespace in subjects', () => {
    expect(normalizeCareersEmailSubject('  RE: Fwd:  Senior   React Engineer ')).toBe(
      'senior react engineer',
    )
  })

  it.each([
    [
      'sender and subject',
      { senderEmail: 'ada@example.com', subject: 'Role', cvFileName: 'a.pdf' },
      { senderEmail: 'ADA@example.com', subject: 'RE: role', cvFileName: 'b.pdf' },
    ],
    [
      'sender and CV',
      { senderEmail: 'ada@example.com', subject: 'Role A', cvFileName: 'Ada CV.pdf' },
      { senderEmail: ' ADA@example.com ', subject: 'Role B', cvFileName: ' ada   cv.PDF ' },
    ],
    [
      'subject and CV',
      { senderEmail: 'ada@example.com', subject: 'Role', cvFileName: 'Ada CV.pdf' },
      { senderEmail: 'grace@example.com', subject: 'fw: Role', cvFileName: 'ada cv.pdf' },
    ],
  ])('matches rows when %s match', (_label, first, second) => {
    expect(
      careersEmailRowsMatch(row('first', '2026-08-27', first), row('second', '2026-08-26', second)),
    ).toBe(true)
  })

  it('keeps rows separate when only one signal matches', () => {
    const groups = groupCareersEmailRows([
      row('newer', '2026-08-28', { senderEmail: 'ada@example.com' }),
      row('older', '2026-08-27', { senderEmail: 'ada@example.com' }),
    ])

    expect(groups.map((group) => group.canonical.messageId)).toEqual(['newer', 'older'])
  })

  it('keeps the newest direct match as the canonical row', () => {
    const shared = { senderEmail: 'ada@example.com', subject: 'Role' }
    const groups = groupCareersEmailRows([
      row('older', '2026-08-26', shared),
      row('newest', '2026-08-28', shared),
      row('middle', '2026-08-27', shared),
    ])

    expect(groups).toEqual([
      {
        canonical: expect.objectContaining({ messageId: 'newest' }),
        duplicateMessageIds: ['middle', 'older'],
      },
    ])
  })

  it('does not collapse a row through a transitive-only match', () => {
    const groups = groupCareersEmailRows([
      row('a', '2026-08-28', {
        senderEmail: 'a@x.com',
        subject: 'Role',
        cvFileName: 'a.pdf',
      }),
      row('b', '2026-08-27', {
        senderEmail: 'a@x.com',
        subject: 'Role',
        cvFileName: 'b.pdf',
      }),
      row('c', '2026-08-26', {
        senderEmail: 'a@x.com',
        subject: 'Other',
        cvFileName: 'b.pdf',
      }),
    ])

    expect(groups.map((group) => [group.canonical.messageId, group.duplicateMessageIds])).toEqual([
      ['a', ['b']],
      ['c', []],
    ])
  })
})
