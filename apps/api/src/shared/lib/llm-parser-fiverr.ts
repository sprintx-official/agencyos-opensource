import { AGENCY_NAME } from './agency'
import type { ParseResult } from '@agencyos/types'
import { logger } from './logger'
import { runImportParse } from './llm-parser-model'
import { FIVERR_CHAT_JSON_SCHEMA } from './llm-parser-json-schemas'
import { FiverrChatResult, type FiverrChatResultType } from './llm-parser-fiverr-schema'
import { FIVERR_SYSTEM_PROMPT } from './llm-parser-fiverr-prompt'
import { COMMERCIAL_REVIEW_PROMPT } from './llm-commercial-review-prompt'
import { mapFiverrToParseResult } from './llm-parser-fiverr-mapper'

const FIVERR_LINE_THRESHOLD = 1000
const FIVERR_CHUNK_TARGET = 800
const FIVERR_INITIAL_RE = /^[A-Z]$/
const FIVERR_DATE_RE = /^\d{1,2}\s+[A-Za-z]{3}(?:\s+\d{4})?,?\s+\d{1,2}:\d{2}$/

function findFiverrMessageBoundaries(lines: string[]): number[] {
  const boundaries: number[] = []
  for (let i = 0; i < lines.length; i++) {
    if (!FIVERR_INITIAL_RE.test(lines[i].trim())) continue
    let j = i + 1
    while (j < lines.length && lines[j].trim() === '') j++
    if (j >= lines.length) continue
    const nameLine = lines[j].trim()
    if (!nameLine || FIVERR_INITIAL_RE.test(nameLine) || FIVERR_DATE_RE.test(nameLine)) continue
    j++
    let foundDate = false
    for (let k = 0; k < 6 && j + k < lines.length; k++) {
      const line = lines[j + k].trim()
      if (FIVERR_DATE_RE.test(line)) {
        foundDate = true
        break
      }
      if (
        line === '' ||
        line === 'Me' ||
        line.includes(`from ${AGENCY_NAME}'s team`) ||
        line.includes('Pro ')
      )
        continue
      if (FIVERR_INITIAL_RE.test(line)) break
    }
    if (foundDate) boundaries.push(i)
  }
  return boundaries
}

function chunkFiverrText(rawContent: string): string[] {
  const lines = rawContent.split('\n')
  if (lines.length <= FIVERR_LINE_THRESHOLD) return [rawContent]

  const boundaries = findFiverrMessageBoundaries(lines)
  if (boundaries.length === 0) return [rawContent]

  const chunks: string[] = []
  let chunkStart = 0
  for (const boundary of boundaries) {
    if (boundary - chunkStart >= FIVERR_CHUNK_TARGET) {
      chunks.push(lines.slice(chunkStart, boundary).join('\n'))
      chunkStart = boundary
    }
  }
  if (chunkStart < lines.length) {
    chunks.push(lines.slice(chunkStart).join('\n'))
  }
  return chunks
}

async function callFiverrLLM(
  content: string,
  isChunk: boolean,
  chunkIndex?: number,
  totalChunks?: number,
  knownSenders?: string[],
): Promise<FiverrChatResultType> {
  let userContent = `Parse this Fiverr chat export:\n\n<raw_chat>\n${content}\n</raw_chat>`
  if (isChunk) {
    let senderContext = ''
    if (knownSenders && knownSenders.length > 0) {
      senderContext = `\n\nSenders from previous chunks (use these EXACT names for consistency): ${knownSenders.join(', ')}`
    }
    userContent = `Parse this Fiverr chat export (chunk ${chunkIndex! + 1} of ${totalChunks}). Extract all messages exactly as they appear.${senderContext}\n\n<raw_chat>\n${content}\n</raw_chat>`
  }

  try {
    const raw = await runImportParse({
      jsonSchema: FIVERR_CHAT_JSON_SCHEMA,
      prompt: `${FIVERR_SYSTEM_PROMPT}\n${COMMERCIAL_REVIEW_PROMPT}\n\n${userContent}`,
    })
    if (!raw) throw new Error('LLM returned empty response')
    return FiverrChatResult.parse(JSON.parse(raw))
  } catch (err) {
    const chunkInfo = isChunk ? ` (chunk ${chunkIndex! + 1}/${totalChunks})` : ''
    logger.error({ err }, `Fiverr LLM parse failed${chunkInfo}`)
    throw new Error(
      `Failed to parse Fiverr chat${chunkInfo}: ${err instanceof Error ? err.message : String(err)}`,
      { cause: err },
    )
  }
}

export interface FiverrLLMMetadata {
  accountHandle: string | null
  proTier: string | null
}

export async function parseFiverrWithLLM(
  rawContent: string,
): Promise<ParseResult & { fiverrMetadata: FiverrLLMMetadata }> {
  const trimmed = rawContent.replace(/\r\n/g, '\n').trim()
  if (!trimmed) {
    return {
      messages: [],
      detectedMeetings: [],
      detectedCredentials: [],
      detectedGig: null,
      detectedBriefs: [],
      warnings: [],
      actionPrompts: [],
      stats: {
        count: 0,
        participants: [],
        dateRange: { start: null, end: null },
        confidenceCounts: { high: 0, medium: 0, low: 0 },
      },
      fiverrMetadata: { accountHandle: null, proTier: null },
    }
  }

  const chunks = chunkFiverrText(trimmed)
  const chunkResults: FiverrChatResultType[] = []
  const knownSenders: string[] = []

  for (let i = 0; i < chunks.length; i++) {
    logger.info({ chunk: i + 1, total: chunks.length }, 'Parsing Fiverr chat chunk')
    const result = await callFiverrLLM(
      chunks[i],
      chunks.length > 1,
      i,
      chunks.length,
      knownSenders.length > 0 ? knownSenders : undefined,
    )
    chunkResults.push(result)
    for (const msg of result.messages) {
      if (!knownSenders.includes(msg.senderName)) knownSenders.push(msg.senderName)
    }
  }

  const merged: FiverrChatResultType = {
    messages: chunkResults.flatMap((r) => r.messages),
    accountHandle: chunkResults.find((r) => r.accountHandle)?.accountHandle ?? null,
    proTier: chunkResults.find((r) => r.proTier)?.proTier ?? null,
  }

  return {
    ...mapFiverrToParseResult(merged),
    fiverrMetadata: {
      accountHandle: merged.accountHandle,
      proTier: merged.proTier,
    },
  }
}
