import { z } from 'zod'
import type { ParsedMessage } from '@agencyos/types'
import { runImportParse } from '../../shared/lib/llm-parser-model'
import { COMMERCIAL_REVIEW_PROMPT } from '../../shared/lib/llm-commercial-review-prompt'
import { logger } from '../../shared/lib/logger'
import { suggestAgentReview } from './import.agent-review'

const resultSchema = z.object({
  messages: z.array(
    z.object({
      index: z.number().int().min(0),
      commercial_quotes: z.array(z.string()),
    }),
  ),
})

const jsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['messages'],
  properties: {
    messages: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['index', 'commercial_quotes'],
        properties: {
          index: { type: 'integer' },
          commercial_quotes: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
}

export async function detectCommercialMessages(messages: ParsedMessage[]) {
  for (const message of messages) message.agentReview = suggestAgentReview(message.content)
  let offset = 0
  while (offset < messages.length) {
    const batch: Array<{ index: number; content: string }> = []
    let size = 0
    while (offset < messages.length && batch.length < 30 && size < 24_000) {
      const message = messages[offset++]
      if (message.content.length > 24_000) continue
      size += message.content.length
      batch.push({ index: offset - 1, content: message.content })
    }
    if (!batch.length) continue
    try {
      const response = await runImportParse({
        jsonSchema,
        prompt: `${COMMERCIAL_REVIEW_PROMPT}\nReturn one result per index; do not parse or rewrite messages.\n${JSON.stringify(batch)}`,
      })
      const result = resultSchema.parse(JSON.parse(response))
      for (const entry of batch) {
        const matches = result.messages.filter((item) => item.index === entry.index)
        if (matches.length === 1) {
          messages[entry.index].agentReview = suggestAgentReview(
            entry.content,
            matches[0].commercial_quotes,
          )
        }
      }
    } catch {
      logger.warn(
        { count: batch.length },
        'Import commercial suggestions unavailable; messages require manual review',
      )
    }
  }
}
