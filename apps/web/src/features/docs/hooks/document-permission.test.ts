import { describe, expect, it } from 'vitest'
import type { DocInfo } from '@agencyos/types'

import { canEditDocument } from './document-permission'

const doc = {
  id: 'doc-1',
  createdById: 'creator-1',
  shares: [],
} as unknown as DocInfo

describe('document editor permission', () => {
  it('uses the API access permission for inherited and tag-based editors', () => {
    expect(
      canEditDocument({ ...doc, accessPermission: 'EDIT' }, { id: 'user-1', role: 'BUILDER' }),
    ).toBe(true)
  })

  it('keeps view-only watchers read-only', () => {
    expect(
      canEditDocument({ ...doc, accessPermission: 'VIEW' }, { id: 'user-1', role: 'BUILDER' }),
    ).toBe(false)
  })

  it('preserves legacy creator and direct-share checks when permission is absent', () => {
    expect(canEditDocument(doc, { id: 'creator-1', role: 'BUILDER' })).toBe(true)
    expect(
      canEditDocument(
        {
          ...doc,
          shares: [{ userId: 'user-2', permission: 'EDIT' }],
        } as DocInfo,
        { id: 'user-2', role: 'BUILDER' },
      ),
    ).toBe(true)
  })
})
