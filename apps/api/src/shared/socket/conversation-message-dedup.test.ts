import { beforeEach, describe, expect, it, vi } from 'vitest'

const refs = vi.hoisted(() => ({ hydrateRefsForReader: vi.fn(async () => [{ id: 'r1' }]) }))

vi.mock('../lib/prisma', () => ({ prisma: {} }))
vi.mock('../lib/avatar', () => ({ signAllAvatars: vi.fn(async (v: unknown) => v) }))
vi.mock('./conversation-references', () => refs)
vi.mock('./chat-message-emit', () => ({ emitWithHydratedReferences: vi.fn() }))
vi.mock('../../modules/chat-sync/seq', () => ({ nextSeq: vi.fn() }))

import { resolveDedupCallback, signMessageWithSeq } from './conversation-message-create'

describe('resolveDedupCallback', () => {
  beforeEach(() => vi.resetAllMocks())

  it('acks a deleted original as a scrubbed tombstone', async () => {
    const deletedAt = new Date('2026-11-29T10:00:00.000Z')
    const cb = vi.fn()
    await resolveDedupCallback(
      {
        id: 'm0',
        senderId: 'u1',
        content: 'secret',
        metadata: { references: [{ type: 'doc', id: 'd1' }] },
        deletedAt,
        serverSeq: 4n,
        updatedSeq: 9n,
        threadReplies: [],
      } as never,
      'u1',
      'OWNER',
      cb,
    )
    expect(cb).toHaveBeenCalledWith({
      ok: true,
      message: expect.objectContaining({
        id: 'm0',
        content: '',
        metadata: {},
        references: [],
        deletedAt,
        serverSeq: 4,
        updatedSeq: 9,
      }),
    })
    expect(refs.hydrateRefsForReader).not.toHaveBeenCalled()
  })

  it('still reports a collision when another user owns the clientMessageId', async () => {
    const cb = vi.fn()
    await resolveDedupCallback(
      { id: 'm0', senderId: 'u2', deletedAt: null, threadReplies: [] } as never,
      'u1',
      'OWNER',
      cb,
    )
    expect(cb).toHaveBeenCalledWith({ ok: false, error: 'client-message-id-collision' })
  })
})

describe('signMessageWithSeq', () => {
  it('never sends a deleted message with its text', async () => {
    const deletedAt = new Date('2026-11-29T10:00:00.000Z')
    const signed = await signMessageWithSeq({
      id: 'p1',
      content: 'secret',
      metadata: { linkPreview: { url: 'https://x.dev' } },
      deletedAt,
      serverSeq: 4n,
      updatedSeq: 9n,
      threadReplies: [],
    })
    expect(signed).toMatchObject({ id: 'p1', content: '', metadata: {}, deletedAt, updatedSeq: 9 })
  })

  it('keeps a live message as it is', async () => {
    const signed = await signMessageWithSeq({
      id: 'm1',
      content: 'hello',
      metadata: { a: 1 },
      deletedAt: null,
      serverSeq: 4n,
      updatedSeq: 9n,
      threadReplies: [],
    })
    expect(signed).toMatchObject({ content: 'hello', metadata: { a: 1 } })
  })
})
