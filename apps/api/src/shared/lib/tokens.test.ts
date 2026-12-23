import { expect, it } from 'vitest'

process.env.JWT_SECRET = 'access-secret'
process.env.JWT_REFRESH_SECRET = 'refresh-secret'

it('generates distinct refresh tokens within the same second', async () => {
  const { generateRefreshToken, verifyRefreshToken } = await import('./tokens')
  const first = generateRefreshToken({ userId: 'user-1', role: 'OWNER' })
  const second = generateRefreshToken({ userId: 'user-1', role: 'OWNER' })

  expect(first).not.toBe(second)
  expect(verifyRefreshToken(first).jti).toEqual(expect.any(String))
  expect(verifyRefreshToken(second).jti).not.toBe(verifyRefreshToken(first).jti)
})
