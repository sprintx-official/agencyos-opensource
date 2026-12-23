import { describe, expect, it } from 'vitest'
import { channelAccessWhere } from './access'

describe('sales channel access', () => {
  it('allows BD users to read channels owned by another teammate', () => {
    expect(channelAccessWhere('channel-1')).toEqual({
      id: 'channel-1',
      deletedAt: null,
    })
  })
})
