import { describe, expect, it } from 'vitest'
import { accountTaskWhere } from './tasks.account-scope'

describe('accountTaskWhere', () => {
  it('matches tasks linked directly, through a project, or through a deliverable', () => {
    expect(accountTaskWhere('account-1')).toEqual({
      OR: [
        { accountId: 'account-1' },
        { project: { accountId: 'account-1' } },
        { deliverable: { project: { accountId: 'account-1' } } },
      ],
    })
  })
})
