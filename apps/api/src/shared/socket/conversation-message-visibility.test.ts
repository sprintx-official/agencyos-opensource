import { describe, expect, it } from 'vitest'
import { chatSendSchema } from '@agencyos/validation'
import * as validation from '@agencyos/validation'
import * as visibility from './conversation-message-create'
import { createMessageInTx } from './conversation-message-create'

describe('thread reply main timeline visibility', () => {
  it('accepts a boolean alsoSendToMain flag', () => {
    const result = chatSendSchema.safeParse({
      conversationId: 'conversation-1',
      content: 'Important update',
      parentMessageId: 'parent-1',
      alsoSendToMain: true,
    })

    expect(result.success).toBe(true)
  })

  it('rejects a non-boolean alsoSendToMain flag', () => {
    const result = chatSendSchema.safeParse({
      conversationId: 'conversation-1',
      content: 'Important update',
      parentMessageId: 'parent-1',
      alsoSendToMain: 'true',
    })

    expect(result.success).toBe(false)
  })

  it('limits the main timeline to roots and opted-in replies', () => {
    const mainTimelineWhere = (
      visibility as unknown as {
        mainTimelineWhere?: (conversationId: string) => unknown
      }
    ).mainTimelineWhere

    expect(mainTimelineWhere).toBeTypeOf('function')
    expect(mainTimelineWhere?.('conversation-1')).toEqual({
      conversationId: 'conversation-1',
      deletedAt: null,
      AND: [{ OR: [{ parentMessageId: null }, { alsoSendToMain: true }] }],
    })
  })

  it('delivers an opted-in reply to the thread and main timeline', () => {
    const messageDelivery = (
      visibility as unknown as {
        messageDelivery?: (message: {
          parentMessageId: string | null
          alsoSendToMain: boolean
        }) => unknown
      }
    ).messageDelivery

    expect(messageDelivery).toBeTypeOf('function')
    expect(messageDelivery?.({ parentMessageId: 'parent-1', alsoSendToMain: true })).toEqual({
      emitMain: true,
      emitThread: true,
    })
    expect(messageDelivery?.({ parentMessageId: 'parent-1', alsoSendToMain: false })).toEqual({
      emitMain: false,
      emitThread: true,
    })
  })

  it('persists the visibility flag on the single reply row', async () => {
    let createInput: { data?: Record<string, unknown> } | undefined
    const transaction = {
      $queryRaw: async () => [{ msgSeq: 1n }],
      message: {
        create: async (input: { data: Record<string, unknown> }) => {
          createInput = input
          return { id: 'reply-1' }
        },
      },
    }
    const client = {
      message: { findUnique: async () => ({ id: 'reply-1', ...createInput?.data }) },
      $transaction: async (run: (tx: typeof transaction) => Promise<unknown>) => run(transaction),
    } as unknown as Parameters<typeof createMessageInTx>[0]

    await createMessageInTx(client, {
      conversationId: 'conversation-1',
      senderId: 'user-1',
      content: 'Important update',
      parentMessageId: 'parent-1',
      alsoSendToMain: true,
    })

    expect(createInput?.data).toMatchObject({
      parentMessageId: 'parent-1',
      alsoSendToMain: true,
    })
  })

  it('validates precise thread read acknowledgements', () => {
    const schema = (
      validation as unknown as {
        chatThreadReadSchema?: { safeParse: (input: unknown) => { success: boolean } }
      }
    ).chatThreadReadSchema

    expect(schema).toBeDefined()
    expect(
      schema?.safeParse({
        conversationId: 'conversation-1',
        parentMessageId: 'parent-1',
        throughMessageId: 'reply-1',
      }).success,
    ).toBe(true)
    expect(
      schema?.safeParse({
        conversationId: 'conversation-1',
        parentMessageId: 'parent-1',
      }).success,
    ).toBe(false)
  })
})
