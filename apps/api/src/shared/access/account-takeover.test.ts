import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const findUnique = vi.hoisted(() => vi.fn())
vi.mock('../lib/prisma', () => ({ prisma: { user: { findUnique, update: vi.fn() } } }))

import { setUserPassword } from '../../modules/users/users.service'
import { setAccessStates } from './access-state'
import { mayChangeEmail } from './account-takeover'

const hr = { userId: 'hr', role: 'HR' }
const owner = { userId: 'owner', role: 'OWNER' }
const custom = { id: 'u', role: 'BUILDER', accessRoleId: 'r1', email: 'u@example.com' }
const builtIn = { id: 'u', role: 'BD', accessRoleId: null, email: 'u@example.com' }

beforeEach(() => findUnique.mockResolvedValue(custom))
afterEach(() => setAccessStates(new Map()))

describe('signing in as someone with a custom role', () => {
  it('cannot be arranged by HR through a password reset', async () => {
    await expect(setUserPassword(hr, 'u', 'a-long-password')).rejects.toThrow('Only an owner')
  })

  it('cannot be arranged by HR through the sign-in email', async () => {
    expect(await mayChangeEmail(hr, 'u', 'mine@example.com')).toBe(false)
    expect(await mayChangeEmail(hr, 'u', 'u@example.com')).toBe(true)
  })

  it('is left to owners', async () => {
    expect(await mayChangeEmail(owner, 'u', 'new@example.com')).toBe(true)
    await expect(setUserPassword(owner, 'u', 'a-long-password')).resolves.toBeUndefined()
  })

  it('leaves HR as before for built-in roles', async () => {
    findUnique.mockResolvedValue(builtIn)
    expect(await mayChangeEmail(hr, 'u', 'new@example.com')).toBe(true)
    await expect(setUserPassword(hr, 'u', 'a-long-password')).resolves.toBeUndefined()
  })

  it('never lets a custom role change anyone else sign-in email', async () => {
    findUnique.mockResolvedValue({ ...builtIn, role: 'OWNER' })
    setAccessStates(
      new Map([['c', { role: 'BUILDER', accessRole: { id: 'r', name: 'R', modules: {} } }]]),
    )
    expect(await mayChangeEmail({ userId: 'c', role: 'HR' }, 'u', 'mine@example.com')).toBe(false)
  })
})
