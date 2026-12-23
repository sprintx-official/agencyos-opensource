import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ runImportParse: vi.fn() }))
vi.mock('./llm-parser-model', () => ({ runImportParse: mocks.runImportParse }))

import { parseChatWithLLM } from './llm-parser'
import { CHAT_PARSE_JSON_SCHEMA } from './llm-parser-json-schemas'

const chatResponse = JSON.stringify({
  messages: [
    {
      sender_name: 'Adler',
      content: 'hello there',
      commercial_quotes: [],
      sent_at: '2025-10-14T21:32:15.000Z',
      confidence: 'HIGH',
      message_type: 'TEXT',
      attachment_refs: [],
      reply_quote: null,
      system_card_type: null,
      system_card_data: null,
    },
  ],
  detected_meetings: [],
  detected_credentials: [],
  detected_gig: null,
  detected_platform: 'WHATSAPP',
})

describe('parseChatWithLLM', () => {
  beforeEach(() => vi.clearAllMocks())

  it('runs the model with the chat schema and maps its JSON into a ParseResult', async () => {
    mocks.runImportParse.mockResolvedValue(chatResponse)

    const result = await parseChatWithLLM('raw chat', 'WHATSAPP')

    expect(mocks.runImportParse).toHaveBeenCalledWith(
      expect.objectContaining({ jsonSchema: CHAT_PARSE_JSON_SCHEMA }),
    )
    expect(result.messages).toHaveLength(1)
    expect(result.messages[0]).toMatchObject({ senderName: 'Adler', confidence: 'HIGH' })
    expect(result.stats.participants).toEqual(['Adler'])
    expect(result.messages[0].agentReview).toEqual({
      redactions: [],
      approved: false,
      detectionStatus: 'complete',
    })
    expect(mocks.runImportParse).toHaveBeenCalledTimes(1)
    expect(mocks.runImportParse.mock.calls[0][0].prompt).toContain('commercial_quotes')
  })

  it('wraps model failures in a descriptive error', async () => {
    mocks.runImportParse.mockRejectedValue(new Error('ANTHROPIC_API_KEY not set'))

    await expect(parseChatWithLLM('raw chat', 'WHATSAPP')).rejects.toThrow('Failed to parse chat')
  })

  it('returns an empty result for blank content without invoking the model', async () => {
    const result = await parseChatWithLLM('   ', 'WHATSAPP')

    expect(mocks.runImportParse).not.toHaveBeenCalled()
    expect(result.messages).toEqual([])
  })
})
