// @vitest-environment jsdom

import { describe, expect, it, vi } from 'vitest'
import { confirmJoinedWithoutBlocking } from './huddle-join-confirmation'

describe('confirmJoinedWithoutBlocking', () => {
  it('does not reject when the backend join-confirmation request fails', async () => {
    const confirm = vi.fn().mockRejectedValue(new Error('Not found'))

    await expect(confirmJoinedWithoutBlocking('huddle-1', confirm)).resolves.toBeUndefined()

    expect(confirm).toHaveBeenCalledWith('huddle-1')
  })
})
