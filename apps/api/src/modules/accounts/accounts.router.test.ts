import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const svcMock = vi.hoisted(() => ({
  listAccountOptions: vi.fn(),
  quickCreateAccount: vi.fn(),
  findAccountForUser: vi.fn(),
  updateAccount: vi.fn(),
}))

vi.mock('./accounts.service', () => ({
  listAccountOptions: svcMock.listAccountOptions,
  listTags: vi.fn(),
  listCountries: vi.fn(),
  createTag: vi.fn(),
  getAccountsStats: vi.fn(),
  listAccounts: vi.fn(),
  quickCreateAccount: svcMock.quickCreateAccount,
  getAccountById: vi.fn(),
  formatAccountDetail: vi.fn(),
  createAccount: vi.fn(),
  findAccountForUser: svcMock.findAccountForUser,
  updateAccount: svcMock.updateAccount,
  deleteAccount: vi.fn(),
}))

vi.mock('./contacts.router', () => ({ contactsRouter: express.Router() }))
vi.mock('./assignments.router', () => ({ assignmentsRouter: express.Router() }))
vi.mock('./bulk.router', () => ({ bulkRouter: express.Router() }))

process.env.JWT_SECRET = 'test-jwt-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

let server: http.Server
let base: string
let generateAccessToken: typeof import('../../shared/lib/tokens').generateAccessToken

beforeAll(async () => {
  ;({ generateAccessToken } = await import('../../shared/lib/tokens'))
  const { accountRouter } = await import('./accounts.router')
  const app = express()
  app.use(express.json())
  app.use('/accounts', accountRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  const port = (server.address() as AddressInfo).port
  base = `http://127.0.0.1:${port}/accounts`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
})

function token(role: string): string {
  return generateAccessToken({ userId: '11111111-1111-1111-1111-111111111111', role })
}

describe('account options route', () => {
  it('allows builders to fetch account options', async () => {
    svcMock.listAccountOptions.mockResolvedValueOnce([
      { id: 'a1', name: 'Contoso Care', status: 'ACTIVE' },
    ])

    const res = await fetch(`${base}/options`, {
      headers: { authorization: `Bearer ${token('BUILDER')}` },
    })

    expect(res.status).toBe(200)
    expect(svcMock.listAccountOptions).toHaveBeenCalledWith({
      userId: '11111111-1111-1111-1111-111111111111',
      role: 'BUILDER',
    })
  })
})

describe('BD Manager account actions', () => {
  it('can create accounts with the existing BD action', async () => {
    svcMock.quickCreateAccount.mockResolvedValueOnce({ account: { id: 'a1', name: 'New account' } })
    const res = await fetch(`${base}/quick-create`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token('BD_MANAGER')}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ name: 'New account' }),
    })
    expect(res.status).toBe(201)
    expect(svcMock.quickCreateAccount).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'New account' }),
    )
  })

  it('cannot change owner-only stats exclusion', async () => {
    svcMock.findAccountForUser.mockResolvedValueOnce({ id: 'a1' })
    const res = await fetch(`${base}/a1`, {
      method: 'PUT',
      headers: {
        authorization: `Bearer ${token('BD_MANAGER')}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ excludedFromStats: true }),
    })
    expect(res.status).toBe(403)
    expect(svcMock.updateAccount).not.toHaveBeenCalled()
  })
})
