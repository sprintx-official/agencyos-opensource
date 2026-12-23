import { describe, it, expect, vi } from 'vitest'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    projectCredential: { findMany: vi.fn().mockResolvedValue([]) },
    message: { findMany: vi.fn().mockResolvedValue([]) },
  },
}))
vi.mock('../../shared/lib/logger', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}))
vi.mock('../../shared/lib/llm-parser', () => ({
  parseChatWithLLM: vi.fn(),
}))
vi.mock('../../shared/lib/llm-parser-fiverr', () => ({
  parseFiverrWithLLM: vi.fn(),
}))
vi.mock('../../shared/lib/llm-parser-model', () => ({
  runImportParse: vi.fn().mockResolvedValue('{"messages":[{"index":0,"commercial_quotes":[]}]}'),
}))

import { parseImport } from './import.parser-service'
import { parseChatWithLLM } from '../../shared/lib/llm-parser'
import { parseFiverrWithLLM } from '../../shared/lib/llm-parser-fiverr'

describe('parseImport — WHATSAPP', () => {
  it('preserves deterministic WhatsApp parsing and adds unapproved commercial suggestions', async () => {
    const result = await parseImport({
      platform: 'WHATSAPP',
      rawContent: '[12/05/2026, 14:30:00] John Doe: hello there',
    })
    expect(result.messages).toHaveLength(1)
    expect(result.messages[0].senderName).toBe('John Doe')
    expect(result.messages[0].platform).toBe('WHATSAPP')
    expect(result.messages[0].agentReview).toMatchObject({
      approved: false,
      detectionStatus: 'complete',
    })
    expect(parseChatWithLLM).not.toHaveBeenCalled()
    expect(parseFiverrWithLLM).not.toHaveBeenCalled()
  })
})
