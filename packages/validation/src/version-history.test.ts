import { describe, expect, it } from 'vitest'
import { versionHistoryListQuerySchema } from './version-history'

describe('version history validation', () => {
  it('defaults and caps revision pagination', () => {
    expect(versionHistoryListQuerySchema.parse({})).toEqual({ limit: 25 })
    expect(versionHistoryListQuerySchema.parse({ limit: '200' })).toEqual({ limit: 100 })
  })
})
