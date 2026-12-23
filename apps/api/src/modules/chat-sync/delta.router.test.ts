import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const access = vi.hoisted(() => vi.fn())
const getBootstrap = vi.hoisted(() => vi.fn())
const listCursorsFor = vi.hoisted(() => vi.fn())
const getDelta = vi.hoisted(() => vi.fn())
const referencingMessages = vi.hoisted(() => vi.fn())
const attachReferences = vi.hoisted(() => vi.fn())

vi.mock('../../shared/lib/conversation-access', () => ({ checkConversationAccess: access }))
vi.mock('./bootstrap.service', () => ({ getBootstrap }))
vi.mock('./delta.service', () => ({ getDelta, referencingMessages }))
vi.mock('../project-chat/project-chat.references', () => ({ attachReferences }))
vi.mock('../chat-cursors/chat-cursors.service', () => ({ listCursorsFor }))
vi.mock('../../shared/socket/conversation-message-create', () => ({
  signMessageWithSeq: (row: unknown) => Promise.resolve(row),
}))

process.env.JWT_SECRET = 'test-jwt-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const USER_ID = '11111111-1111-1111-1111-111111111111'
const CONVERSATION_ID = '22222222-2222-2222-2222-222222222222'
let server: http.Server
let base: string
let generateAccessToken: typeof import('../../shared/lib/tokens').generateAccessToken

beforeAll(async () => {
  ;({ generateAccessToken } = await import('../../shared/lib/tokens'))
  const { chatDeltaRouter } = await import('./delta.router')
  const app = express()
  app.use(express.json())
  app.use('/conversations', chatDeltaRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/conversations`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  access.mockResolvedValue({ ok: true, conversation: { id: CONVERSATION_ID } })
  getBootstrap.mockResolvedValue({ rows: [], cursor: '0' })
  listCursorsFor.mockResolvedValue({ members: ['u1', 'u2'], cursors: [] })
  getDelta.mockResolvedValue({ rows: [], hasMore: false })
  attachReferences.mockImplementation((_u: string, _r: string, rows: { id: string }[]) =>
    Promise.resolve(rows.map((row) => ({ ...row, references: [{ type: 'task', id: 't1' }] }))),
  )
})

describe('bootstrap route', () => {
  it('bootstrap includes cursors', async () => {
    const token = generateAccessToken({ userId: USER_ID, role: 'BUILDER' })
    const res = await fetch(`${base}/${CONVERSATION_ID}/messages/bootstrap`, {
      headers: { authorization: `Bearer ${token}` },
    })
    const json = (await res.json()) as any
    expect(res.status).toBe(200)
    expect(json.cursors).toEqual({ members: ['u1', 'u2'], cursors: [] })
    expect(listCursorsFor).toHaveBeenCalledWith(CONVERSATION_ID)
  })
})

type SyncPage = { rows: { references: unknown }[]; hasMore?: boolean }

describe('references for mobile sync', () => {
  const row = { id: 'm1', metadata: { references: [{ type: 'task', id: 't1' }] } }

  it('bootstrap rows carry hydrated references for the viewer', async () => {
    getBootstrap.mockResolvedValue({ rows: [row], cursor: '0' })
    const token = generateAccessToken({ userId: USER_ID, role: 'BUILDER' })
    const res = await fetch(`${base}/${CONVERSATION_ID}/messages/bootstrap`, {
      headers: { authorization: `Bearer ${token}` },
    })
    const json = (await res.json()) as SyncPage
    expect(res.status).toBe(200)
    expect(attachReferences).toHaveBeenCalledWith(USER_ID, 'BUILDER', [row])
    expect(json.rows[0].references).toEqual([{ type: 'task', id: 't1' }])
  })

  it('delta rows carry hydrated references for the viewer', async () => {
    getDelta.mockResolvedValue({ rows: [row], hasMore: false })
    const token = generateAccessToken({ userId: USER_ID, role: 'BUILDER' })
    const res = await fetch(`${base}/${CONVERSATION_ID}/messages/delta?afterSeq=0`, {
      headers: { authorization: `Bearer ${token}` },
    })
    const json = (await res.json()) as SyncPage
    expect(res.status).toBe(200)
    expect(attachReferences).toHaveBeenCalledWith(USER_ID, 'BUILDER', [row])
    expect(json.rows[0].references).toEqual([{ type: 'task', id: 't1' }])
    expect(json.hasMore).toBe(false)
  })
})

describe('reference refresh', () => {
  type RefMap = { data: Record<string, unknown[]> }
  const url = (ids: string) => `${base}/${CONVERSATION_ID}/messages/references?ids=${ids}`
  const auth = () => ({
    headers: {
      authorization: `Bearer ${generateAccessToken({ userId: USER_ID, role: 'BUILDER' })}`,
    },
  })

  it('returns freshly hydrated references for the requested messages', async () => {
    const rows = [
      { id: 'm1', metadata: { references: [{ type: 'task', id: 't1' }] } },
      { id: 'm2', metadata: { references: [{ type: 'task', id: 't1' }] } },
    ]
    referencingMessages.mockResolvedValue(rows)
    const res = await fetch(url('m1,m2'), auth())
    const json = (await res.json()) as RefMap
    expect(res.status).toBe(200)
    expect(referencingMessages).toHaveBeenCalledWith(expect.anything(), CONVERSATION_ID, [
      'm1',
      'm2',
    ])
    expect(attachReferences).toHaveBeenCalledWith(USER_ID, 'BUILDER', rows)
    expect(json.data).toEqual({
      m1: [{ type: 'task', id: 't1' }],
      m2: [{ type: 'task', id: 't1' }],
    })
  })

  it('rejects more than 100 ids', async () => {
    const ids = Array.from({ length: 101 }, (_, i) => `m${i}`).join(',')
    const res = await fetch(url(ids), auth())
    expect(res.status).toBe(400)
    expect(referencingMessages).not.toHaveBeenCalled()
  })
})
