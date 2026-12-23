import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ runImportParse: vi.fn() }))
vi.mock('./llm-parser-model', () => ({ runImportParse: mocks.runImportParse }))

import { parseFiverrWithLLM } from './llm-parser-fiverr'

const fiverrResponse = JSON.stringify({
  messages: [
    {
      senderName: 'Jordan',
      sentAt: '2026-03-16T22:52:00.000Z',
      type: 'TEXT',
      senderRole: 'CLIENT',
      content: 'can you help?',
      commercialQuotes: [],
      gig: null,
      brief: null,
      meeting: null,
      offer: null,
      credentials: null,
      attachments: null,
      replyTo: null,
    },
  ],
  accountHandle: 'jordan',
  proTier: null,
})

describe('parseFiverrWithLLM', () => {
  beforeEach(() => vi.clearAllMocks())

  it('validates and maps a model Fiverr response', async () => {
    mocks.runImportParse.mockResolvedValue(fiverrResponse)

    const result = await parseFiverrWithLLM('Jordan\n16 Mar, 22:52\ncan you help?')

    expect(result.messages[0]).toMatchObject({ senderName: 'Jordan', platform: 'FIVERR' })
    expect(result.fiverrMetadata.accountHandle).toBe('jordan')
    expect(result.messages[0].agentReview).toEqual({
      redactions: [],
      approved: false,
      detectionStatus: 'complete',
    })
    expect(mocks.runImportParse).toHaveBeenCalledTimes(1)
    expect(mocks.runImportParse.mock.calls[0][0].prompt).toContain('commercialQuotes')
  })

  it('rejects a response that fails schema validation', async () => {
    mocks.runImportParse.mockResolvedValue(JSON.stringify({ messages: 'not-an-array' }))

    await expect(parseFiverrWithLLM('Jordan\n16 Mar, 22:52\nhi')).rejects.toThrow(
      'Failed to parse Fiverr chat',
    )
  })
})
