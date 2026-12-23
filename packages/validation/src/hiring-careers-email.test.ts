import { describe, expect, it } from 'vitest'
import {
  bulkDismissCareersEmailCandidatesSchema,
  bulkImportCareersEmailCandidatesSchema,
} from './hiring'

const item = { messageId: 'message-1', attachmentId: 'attachment-1', name: ' Ada ' }

describe('careers email bulk validation', () => {
  it('accepts and trims a valid bulk import', () => {
    expect(bulkImportCareersEmailCandidatesSchema.parse({ items: [item] })).toEqual({
      items: [{ ...item, name: 'Ada' }],
    })
  })

  it.each([[], Array.from({ length: 51 }, (_, index) => ({ ...item, messageId: `m-${index}` }))])(
    'rejects invalid batch length',
    (items) => {
      expect(bulkImportCareersEmailCandidatesSchema.safeParse({ items }).success).toBe(false)
    },
  )

  it('rejects duplicate import and dismissal message IDs', () => {
    expect(
      bulkImportCareersEmailCandidatesSchema.safeParse({
        items: [item, { ...item, attachmentId: 'attachment-2' }],
      }).success,
    ).toBe(false)
    expect(
      bulkDismissCareersEmailCandidatesSchema.safeParse({ messageIds: ['m-1', 'm-1'] }).success,
    ).toBe(false)
  })
})
