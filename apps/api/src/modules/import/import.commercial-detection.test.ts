import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ParsedMessage } from '@agencyos/types'
vi.mock('../../shared/lib/llm-parser-model', () => ({ runImportParse: vi.fn() }))
vi.mock('../../shared/lib/logger', () => ({ logger: { warn: vi.fn() } }))
import { runImportParse } from '../../shared/lib/llm-parser-model'
import { detectCommercialMessages } from './import.commercial-detection'

const message = (content: string): ParsedMessage => ({
  content,
  senderName: 'Client',
  sentAt: null,
  confidence: 'HIGH',
  platform: 'WHATSAPP',
})

describe('commercial detection for deterministic imports', () => {
  beforeEach(() => vi.resetAllMocks())

  it('keeps originals unchanged and returns unapproved ranges, including after oversized messages', async () => {
    vi.mocked(runImportParse).mockResolvedValue(
      JSON.stringify({ messages: [{ index: 1, commercial_quotes: ['Pay $50.'] }] }),
    )
    const messages = [message('x'.repeat(24_001)), message('Build login. Pay $50.')]
    await detectCommercialMessages(messages)
    expect(messages[0].agentReview?.detectionStatus).toBe('failed')
    expect(messages[1].content).toBe('Build login. Pay $50.')
    expect(messages[1].agentReview).toEqual({
      redactions: [{ start: 13, end: 21 }],
      approved: false,
      detectionStatus: 'complete',
    })
  })

  it('does not treat omitted or duplicate model results as a clean detection', async () => {
    vi.mocked(runImportParse).mockResolvedValue(
      JSON.stringify({
        messages: [
          { index: 0, commercial_quotes: [] },
          { index: 0, commercial_quotes: [] },
        ],
      }),
    )
    const messages = [message('Budget $50'), message('Build login')]
    await detectCommercialMessages(messages)
    expect(
      messages.every(
        (item) => item.agentReview?.detectionStatus === 'failed' && !item.agentReview.approved,
      ),
    ).toBe(true)
  })

  it('allows a manual review when the model fails', async () => {
    vi.mocked(runImportParse).mockRejectedValue(new Error('offline'))
    const messages = [message('Build login')]
    await detectCommercialMessages(messages)
    expect(messages[0].agentReview).toEqual({
      redactions: [],
      approved: false,
      detectionStatus: 'failed',
    })
  })
})
