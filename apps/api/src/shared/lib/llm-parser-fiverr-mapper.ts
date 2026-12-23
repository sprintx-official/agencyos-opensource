import type {
  ParsedMessage,
  ParseResult,
  DetectedMeeting,
  DetectedCredential,
  DetectedGig,
  DetectedBrief,
  ActionPrompt,
  ParseConfidence,
} from '@agencyos/types'
import type { FiverrChatResultType } from './llm-parser-fiverr-schema'
import { suggestAgentReview } from '../../modules/import/import.agent-review'

const FIVERR_NOISE_CONTENT = new Set([
  'Profile Image',
  'WE HAVE YOUR BACK',
  'Learn more',
  'Related item image',
  'Download All',
  'View order',
  'Edited',
  'Show more',
  'Show less',
  'Read more',
  'PROMOTED',
  '—',
  'Replied',
])
const FIVERR_NOISE_PREFIXES = [
  'For added safety',
  'Did something happen',
  'This video call will be recorded',
  "You're inviting",
  'Your call invitation was sent',
  'Both you and',
  'This message contains',
  'Please note',
  'Fiverr Pro Gold clients',
  'Fiverr Pro Silver clients',
  'Last seen',
  'local time',
]
const FILE_COUNT_RE = /^\d+\s+Files?$/

function cleanFiverrContent(content: string | null): string | null {
  if (!content) return null
  const lines = content.split('\n').filter((line) => {
    const t = line.trim()
    if (FIVERR_NOISE_CONTENT.has(t)) return false
    if (FILE_COUNT_RE.test(t)) return false
    if (FIVERR_NOISE_PREFIXES.some((p) => t.startsWith(p))) return false
    return true
  })
  const result = lines.join('\n').trim()
  return result || null
}

export function mapFiverrToParseResult(result: FiverrChatResultType): ParseResult {
  const detectedMeetings: DetectedMeeting[] = []
  const detectedCredentials: DetectedCredential[] = []
  const detectedBriefs: DetectedBrief[] = []
  const actionPrompts: ActionPrompt[] = []
  let detectedGig: DetectedGig | null = null

  // Step 1: Filter phantom messages and build raw→filtered index map
  const filteredIndices: number[] = []
  const messages: ParsedMessage[] = []

  for (let raw = 0; raw < result.messages.length; raw++) {
    const msg = result.messages[raw]
    const content = cleanFiverrContent(msg.content) || ''
    const hasAttachments = msg.attachments && msg.attachments.length > 0

    if (
      !content &&
      !hasAttachments &&
      !['VIDEO_CALL', 'CUSTOM_OFFER', 'ORDER_REQUEST'].includes(msg.type) &&
      !msg.brief
    ) {
      continue // phantom — skip
    }

    const idx = messages.length // this message's index in the filtered array
    filteredIndices.push(raw)

    // Map message type
    let messageType: 'TEXT' | 'SYSTEM' | 'FILE' = 'TEXT'
    if (['VIDEO_CALL', 'CUSTOM_OFFER', 'ORDER_REQUEST', 'BRIEF'].includes(msg.type))
      messageType = 'SYSTEM'
    if (!content && hasAttachments) messageType = 'FILE'

    // Map system card
    let systemCardType: ParsedMessage['systemCardType'] | undefined
    let systemCardData: Record<string, string | null> | undefined
    if (msg.type === 'VIDEO_CALL' && msg.meeting) {
      systemCardType = 'VIDEO_CALL'
      systemCardData = {
        type: 'VIDEO_CALL',
        duration: msg.meeting.duration,
        hasRecording: String(msg.meeting.hasRecording),
      }
      detectedMeetings.push({
        senderName: msg.senderName,
        sentAt: msg.sentAt,
        duration: msg.meeting.duration,
        hasRecording: msg.meeting.hasRecording,
        rawContent: content || 'Video call',
      })
      actionPrompts.push({
        type: 'MEETING',
        title: `Video call${msg.meeting.duration ? ` (${msg.meeting.duration})` : ''}`,
        sourceMessageIndex: idx,
        data: { duration: msg.meeting.duration, hasRecording: msg.meeting.hasRecording },
        required: false,
      })
    }
    if (msg.type === 'CUSTOM_OFFER' && msg.offer) {
      systemCardType = 'CUSTOM_OFFER'
      systemCardData = {
        type: 'CUSTOM_OFFER',
        price: msg.offer.price != null ? String(msg.offer.price) : null,
        delivery: msg.offer.delivery,
        description: msg.offer.description,
      }
      actionPrompts.push({
        type: 'OFFER',
        title: `Custom offer${msg.offer.price != null ? ` ($${msg.offer.price})` : ''}`,
        sourceMessageIndex: idx,
        data: msg.offer,
        required: false,
      })
    }
    if (msg.type === 'ORDER_REQUEST' && msg.offer) {
      systemCardType = 'ORDER_REQUEST'
      systemCardData = {
        type: 'ORDER_REQUEST',
        price: msg.offer.price != null ? String(msg.offer.price) : null,
        delivery: msg.offer.delivery,
        description: msg.offer.description,
      }
      actionPrompts.push({
        type: 'OFFER',
        title: `Order request${msg.offer.price != null ? ` ($${msg.offer.price})` : ''}`,
        sourceMessageIndex: idx,
        data: msg.offer,
        required: false,
      })
    }

    // Gig
    if (msg.gig && !detectedGig) {
      detectedGig = {
        title: msg.gig.title,
        platform: 'FIVERR',
        url: null,
        imageUrl: null,
      }
      actionPrompts.push({
        type: 'GIG',
        title: `Gig: ${msg.gig.title}`,
        sourceMessageIndex: idx,
        data: { title: msg.gig.title, isPromoted: msg.gig.isPromoted },
        required: false,
      })
    }

    // Brief
    if (msg.type === 'BRIEF' && msg.brief) {
      detectedBriefs.push({
        title: msg.brief.title,
        description: msg.brief.description,
        budget: msg.brief.budget,
        budgetType: msg.brief.budgetType,
        budgetRaw: msg.brief.budgetRaw,
        deliveryDays: msg.brief.deliveryDays,
        deliveryRaw: msg.brief.deliveryRaw,
        companyWebsite: msg.brief.companyWebsite,
        industry: msg.brief.industry,
        techStack: msg.brief.techStack,
        responseCount: msg.brief.responseCount,
        references: [],
        additionalInfo: null,
        briefResponseMessageIndex: null,
      })
      actionPrompts.push({
        type: 'BRIEF',
        title: `Brief detected: ${msg.brief.title}`,
        sourceMessageIndex: idx,
        data: msg.brief,
        required: false,
      })
    }

    // Brief response → link to detected brief
    if (msg.type === 'BRIEF_RESPONSE' && detectedBriefs.length > 0) {
      detectedBriefs[detectedBriefs.length - 1].briefResponseMessageIndex = idx
    }

    // Credentials
    if (msg.credentials && msg.credentials.length > 0) {
      for (const cred of msg.credentials) {
        detectedCredentials.push({
          label: cred.label,
          type: cred.type as DetectedCredential['type'],
          value: { raw: cred.value },
          sourceMessageIndex: idx,
          context: `Detected in message from ${msg.senderName}`,
          action: 'CREATE',
          existingLabel: null,
        })
      }
    }

    // Attachments → action prompts
    if (msg.attachments) {
      for (const att of msg.attachments) {
        const match = att.match(/^(.+?)\s*\((.+?)\)$/)
        actionPrompts.push({
          type: 'FILE_UPLOAD',
          title: `File referenced: ${att}`,
          sourceMessageIndex: idx,
          data: { fileName: match?.[1] ?? att, fileSize: match?.[2] ?? null },
          required: false,
        })
      }
    }

    const senderType = msg.senderRole === 'TEAM' ? ('TEAM_MEMBER' as const) : undefined

    messages.push({
      senderName: msg.senderName,
      content: content || '',
      agentReview: suggestAgentReview(content || '', msg.commercialQuotes),
      sentAt: msg.sentAt,
      confidence: 'HIGH' as ParseConfidence,
      platform: 'FIVERR',
      ...(messageType !== 'TEXT' ? { messageType } : {}),
      ...(senderType ? { senderType } : {}),
      ...(msg.attachments && msg.attachments.length > 0 ? { attachmentRefs: msg.attachments } : {}),
      ...(msg.replyTo
        ? { replyQuote: { quotedSender: msg.replyTo.sender, quotedText: msg.replyTo.text } }
        : {}),
      ...(systemCardType ? { systemCardType } : {}),
      ...(systemCardData ? { systemCardData } : {}),
      ...(msg.gig ? { gig: { title: msg.gig.title, isPromoted: msg.gig.isPromoted } } : {}),
      ...(msg.type === 'INTERNAL' ? { isInternal: true } : {}),
    })
  }

  const participants = [
    ...new Set(messages.filter((m) => m.senderName !== 'Fiverr Brief').map((m) => m.senderName)),
  ]
  const timestamps = messages
    .map((m) => m.sentAt)
    .filter((t): t is string => t !== null)
    .sort()

  return {
    messages,
    detectedMeetings,
    detectedCredentials,
    detectedGig,
    detectedBriefs,
    warnings: [],
    actionPrompts,
    stats: {
      count: messages.length,
      participants,
      dateRange: { start: timestamps[0] ?? null, end: timestamps[timestamps.length - 1] ?? null },
      confidenceCounts: { high: messages.length, medium: 0, low: 0 },
    },
  }
}
