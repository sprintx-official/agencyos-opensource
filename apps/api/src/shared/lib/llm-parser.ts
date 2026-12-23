import type {
  ParsedMessage,
  ParseResult,
  DetectedMeeting,
  DetectedCredential,
  DetectedGig,
  ParseConfidence,
} from '@agencyos/types'
import { logger } from './logger'
import { SYSTEM_PROMPT } from './llm-parser-prompt'
import { runImportParse } from './llm-parser-model'
import { CHAT_PARSE_JSON_SCHEMA } from './llm-parser-json-schemas'
import { COMMERCIAL_REVIEW_PROMPT } from './llm-commercial-review-prompt'
import { suggestAgentReview } from '../../modules/import/import.agent-review'

export interface ExistingCredentialHint {
  label: string
  type: string
}

function buildUserPrompt(
  rawContent: string,
  platformHint: string,
  existingCredentials?: ExistingCredentialHint[],
): string {
  let prompt = `<platform>${platformHint}</platform>\n\n`

  if (existingCredentials && existingCredentials.length > 0) {
    prompt += `<existing_credentials>\n`
    for (const c of existingCredentials) {
      prompt += `- "${c.label}" (${c.type})\n`
    }
    prompt += `</existing_credentials>\n\n`
    prompt += `If a message updates an existing credential, set "action": "UPDATE" and "existing_label" to the matching label. Otherwise use "action": "CREATE" and "existing_label": null.\n\n`
  }

  prompt += `<raw_chat>\n${rawContent}\n</raw_chat>\n\nParse the above chat into structured messages. Return only valid JSON.`
  return prompt
}

interface LLMEntry {
  key: string
  value: string | null
}

function entriesToRecord(entries: LLMEntry[] | null | undefined): Record<string, string | null> {
  return Object.fromEntries((entries ?? []).map((e) => [e.key, e.value]))
}

interface LLMReplyQuote {
  quoted_sender: string
  quoted_text: string
}

interface LLMMessage {
  commercial_quotes?: string[]
  sender_name: string
  content: string
  sent_at: string | null
  confidence: string
  message_type: string
  attachment_refs: string[]
  reply_quote: LLMReplyQuote | null
  system_card_type: string | null
  system_card_data: LLMEntry[] | null
}

interface LLMDetectedMeeting {
  sender_name: string
  sent_at: string | null
  duration: string | null
  has_recording: boolean
  raw_content: string
}

interface LLMDetectedCredential {
  label: string
  type: string
  value: LLMEntry[] | null
  source_message_index: number | null
  context: string
  action?: string
  existing_label?: string | null
}

interface LLMDetectedGig {
  title: string
}

interface LLMResponse {
  messages: LLMMessage[]
  detected_meetings: LLMDetectedMeeting[]
  detected_credentials: LLMDetectedCredential[]
  detected_gig: LLMDetectedGig | null
  detected_platform: string
}

function mapConfidence(c: string): ParseConfidence {
  const upper = c?.toUpperCase()
  if (upper === 'HIGH') return 'HIGH'
  if (upper === 'MEDIUM') return 'MEDIUM'
  return 'LOW'
}

function mapLLMResponse(llmResult: LLMResponse, platform: string): ParseResult {
  const messages: ParsedMessage[] = llmResult.messages.map((m) => ({
    senderName: m.sender_name || 'Unknown',
    content: m.content || '',
    agentReview: suggestAgentReview(m.content || '', m.commercial_quotes),
    sentAt: m.sent_at || null,
    confidence: mapConfidence(m.confidence),
    platform,
    messageType:
      m.message_type === 'FILE'
        ? ('FILE' as const)
        : m.message_type === 'SYSTEM'
          ? ('SYSTEM' as const)
          : ('TEXT' as const),
    ...(m.attachment_refs?.length ? { attachmentRefs: m.attachment_refs } : {}),
    ...(m.reply_quote
      ? {
          replyQuote: {
            quotedSender: m.reply_quote.quoted_sender,
            quotedText: m.reply_quote.quoted_text,
          },
        }
      : {}),
    ...(m.system_card_type
      ? { systemCardType: m.system_card_type as ParsedMessage['systemCardType'] }
      : {}),
    ...(m.system_card_data?.length ? { systemCardData: entriesToRecord(m.system_card_data) } : {}),
  }))

  const detectedMeetings: DetectedMeeting[] = (llmResult.detected_meetings || []).map((dm) => ({
    senderName: dm.sender_name,
    sentAt: dm.sent_at || null,
    duration: dm.duration || null,
    hasRecording: dm.has_recording ?? false,
    rawContent: dm.raw_content || '',
  }))

  const detectedCredentials: DetectedCredential[] = (llmResult.detected_credentials || []).map(
    (dc) => ({
      label: dc.label || 'Unknown',
      type: (dc.type || 'OTHER') as DetectedCredential['type'],
      value: entriesToRecord(dc.value),
      sourceMessageIndex: dc.source_message_index ?? null,
      context: dc.context || '',
      action: (dc.action === 'UPDATE' ? 'UPDATE' : 'CREATE') as 'CREATE' | 'UPDATE',
      existingLabel: dc.existing_label || null,
    }),
  )

  const detectedGig: DetectedGig | null = llmResult.detected_gig
    ? { title: llmResult.detected_gig.title, platform, url: null, imageUrl: null }
    : null

  const participants = [...new Set(messages.map((m) => m.senderName))]
  const timestamps = messages
    .map((m) => m.sentAt)
    .filter((t): t is string => t !== null)
    .sort()

  const confidenceCounts = { high: 0, medium: 0, low: 0 }
  for (const m of messages) {
    if (m.confidence === 'HIGH') confidenceCounts.high++
    else if (m.confidence === 'MEDIUM') confidenceCounts.medium++
    else confidenceCounts.low++
  }

  return {
    messages: messages.filter(
      (m) => m.content.trim().length > 0 || (m.attachmentRefs && m.attachmentRefs.length > 0),
    ),
    detectedMeetings,
    detectedCredentials,
    detectedGig,
    stats: {
      count: messages.filter(
        (m) => m.content.trim().length > 0 || (m.attachmentRefs && m.attachmentRefs.length > 0),
      ).length,
      participants,
      dateRange: {
        start: timestamps[0] ?? null,
        end: timestamps[timestamps.length - 1] ?? null,
      },
      confidenceCounts,
    },
    detectedBriefs: [],
    warnings: [],
    actionPrompts: [],
  }
}

const FIVERR_REPLY_RE = /↩\s*Replied/

function postProcessReplyQuotes(
  messages: Array<ParsedMessage & { replyQuote?: { quotedSender: string; quotedText: string } }>,
  rawContent: string,
  platform: string,
): void {
  if (!['FIVERR', 'UPWORK'].includes(platform.toUpperCase())) return

  const lines = rawContent.split('\n')

  for (const msg of messages) {
    if (msg.replyQuote) continue
    if (!msg.content?.trim()) continue

    const contentFirstLine = msg.content.split('\n')[0].trim()
    if (!contentFirstLine) continue

    for (let i = 0; i < lines.length; i++) {
      if (!lines[i].trim().includes(contentFirstLine)) continue

      let j = i - 1
      while (j >= 0 && lines[j].trim() === '') j--

      const quotedLines: string[] = []
      while (j >= 0) {
        const line = lines[j].trim()
        if (FIVERR_REPLY_RE.test(line) || line === 'Replied') break
        if (line === '') {
          j--
          continue
        }
        quotedLines.unshift(line)
        j--
      }

      if (j < 0) continue
      const repliedLine = lines[j].trim()
      if (!FIVERR_REPLY_RE.test(repliedLine) && repliedLine !== 'Replied') continue

      if (quotedLines.length >= 2) {
        const quotedSenderLine = quotedLines[0]
        const quotedSender = quotedSenderLine
          .replace(/\d{1,2}\s+[A-Za-z]{3}(?:\s+\d{4})?,?\s+\d{1,2}:\d{2}\s*$/, '')
          .trim()
        const quotedText = quotedLines.slice(1).join('\n').trim()

        if (quotedSender && quotedText) {
          msg.replyQuote = { quotedSender, quotedText }
        }
      }

      break
    }
  }
}

export async function parseChatWithLLM(
  rawContent: string,
  platformHint: string,
  existingCredentials?: ExistingCredentialHint[],
): Promise<ParseResult> {
  const trimmed = rawContent.replace(/\r\n/g, '\n').trim()

  if (!trimmed) {
    return {
      messages: [],
      detectedMeetings: [],
      detectedCredentials: [],
      detectedGig: null,
      stats: {
        count: 0,
        participants: [],
        dateRange: { start: null, end: null },
        confidenceCounts: { high: 0, medium: 0, low: 0 },
      },
      detectedBriefs: [],
      warnings: [],
      actionPrompts: [],
    }
  }

  let raw: string
  try {
    raw = await runImportParse({
      jsonSchema: CHAT_PARSE_JSON_SCHEMA,
      prompt: `${SYSTEM_PROMPT}\n${COMMERCIAL_REVIEW_PROMPT}\n\n${buildUserPrompt(trimmed, platformHint, existingCredentials)}`,
    })
  } catch (err) {
    logger.error({ err }, 'Chat LLM parse failed')
    throw new Error(`Failed to parse chat: ${err instanceof Error ? err.message : String(err)}`, {
      cause: err,
    })
  }

  if (!raw) {
    logger.warn('LLM returned empty response for chat parse')
    return {
      messages: [],
      detectedMeetings: [],
      detectedCredentials: [],
      detectedGig: null,
      stats: {
        count: 0,
        participants: [],
        dateRange: { start: null, end: null },
        confidenceCounts: { high: 0, medium: 0, low: 0 },
      },
      detectedBriefs: [],
      warnings: [],
      actionPrompts: [],
    }
  }

  let parsed: LLMResponse
  try {
    parsed = JSON.parse(raw) as LLMResponse
  } catch (err) {
    logger.error({ err, raw: raw.substring(0, 500) }, 'Failed to parse LLM JSON response')
    throw new Error('LLM returned invalid JSON', { cause: err })
  }

  if (!Array.isArray(parsed.messages)) {
    logger.warn({ parsed }, 'LLM response missing messages array')
    parsed.messages = []
  }

  const result = mapLLMResponse(parsed, platformHint)
  postProcessReplyQuotes(result.messages, trimmed, platformHint)

  return result
}
