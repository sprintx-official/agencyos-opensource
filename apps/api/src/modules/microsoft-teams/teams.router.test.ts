import express from 'express'
import cookieParser from 'cookie-parser'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
const callbacks = vi.hoisted(() => ({
  complete: vi.fn().mockResolvedValue('https://os.test/settings?teams=connected'),
}))
vi.mock('./teams.service', () => ({
  teamsStatus: async () => ({ configured: true, connected: false }),
}))
vi.mock('./teams-sync', () => ({ syncTeamsChat: vi.fn() }))
vi.mock('./teams-config', () => ({
  teamsConfig: () => ({
    frontend: 'https://os.test',
    callback: 'https://api.test/api/v1/microsoft-teams/callback',
  }),
}))
vi.mock('./teams-oauth', () => ({
  beginTeamsAuthorization: async () => ({
    authorizationUrl: 'https://login.microsoftonline.com/tenant/authorize?state=browser-secret',
  }),
  completeTeamsAuthorization: callbacks.complete,
}))
let server: http.Server
let base: string
let sign: typeof import('../../shared/lib/tokens').generateAccessToken
beforeAll(async () => {
  vi.stubEnv('JWT_SECRET', 'teams-test-secret')
  vi.stubEnv('JWT_REFRESH_SECRET', 'teams-refresh-secret')
  ;({ generateAccessToken: sign } = await import('../../shared/lib/tokens'))
  const { microsoftTeamsRouter } = await import('./teams.router')
  const app = express()
  app.use(express.json(), cookieParser())
  app.use('/api/v1/microsoft-teams', microsoftTeamsRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/microsoft-teams`
})
afterAll(async () => {
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()))
})
function request(path: string, role?: string, body?: unknown) {
  return fetch(`${base}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      'content-type': 'application/json',
      ...(role
        ? {
            authorization: `Bearer ${sign({ userId: '11111111-1111-1111-1111-111111111111', role })}`,
          }
        : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
}
it('requires login, blocks clients, and lets employees manage their own connection', async () => {
  expect((await request('/connection')).status).toBe(401)
  expect((await request('/connection', 'CLIENT')).status).toBe(403)
  const response = await request('/connection', 'BUILDER')
  expect(response.status).toBe(200)
  expect(response.headers.get('cache-control')).toBe('no-store')
})
it('rejects ambiguous or absent destinations before linking', async () => {
  expect((await request('/chats', 'BD', { chatId: 'external' })).status).toBe(400)
  expect((await request('/chats?accountId=not-a-uuid', 'BD')).status).toBe(400)
})
it('sets a short-lived HttpOnly browser binding when authorizing', async () => {
  const response = await request('/authorize', 'BD', {})
  expect(response.status).toBe(200)
  const cookie = response.headers.get('set-cookie')!
  expect(cookie).toContain('teams-oauth-browser=browser-secret')
  expect(cookie).toContain('HttpOnly')
  expect(cookie).toContain('SameSite=Lax')
  expect(cookie).toContain('Secure')
})
it('passes the browser binding into the callback and clears its cookie', async () => {
  const response = await fetch(`${base}/callback?state=browser-secret&code=code`, {
    redirect: 'manual',
    headers: { cookie: 'teams-oauth-browser=browser-secret' },
  })
  expect(response.status).toBe(302)
  expect(callbacks.complete).toHaveBeenCalledWith('browser-secret', 'code', 'browser-secret')
  expect(response.headers.get('set-cookie')).toContain('Expires=Thu, 01 Jan 1970')
})
