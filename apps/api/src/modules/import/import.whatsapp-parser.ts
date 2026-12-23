import type { ParseResult, ParsedMessage, ParseWarning } from '@agencyos/types'

interface WhatsAppParseResult extends ParseResult {
  noise: { count: number; lines: string[] }
}

// Bidi / zero-width / formatting marks WhatsApp sprinkles into exported lines.
const MARKS = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g

const DATE = '(\\d{1,2})[./-](\\d{1,2})[./-](\\d{2,4})'
const TIME = '(\\d{1,2}):(\\d{2})(?::(\\d{2}))?(?:[\\s\\u00a0\\u202f]*([AaPp])\\.?\\s?[Mm]\\.?)?'
const SP = '[\\s\\u00a0\\u202f]'
// iOS "Export chat" .txt:  [12/05/2026, 14:30:21] Sender: text   (DATE then TIME)
const IOS_RE = new RegExp(`^\\[${DATE},?${SP}+${TIME}\\]${SP}*(.*)$`)
// Android "Export chat" .txt:  12/05/2026, 14:30 - Sender: text   (DATE then TIME)
const ANDROID_RE = new RegExp(`^${DATE},?${SP}+${TIME}${SP}+-${SP}+(.*)$`)
// WhatsApp Web / Desktop "copy message(s)":  [8:09 AM, 5/2/2026] Sender: text   (TIME then DATE)
const WEB_COPY_RE = new RegExp(`^\\[${TIME},?${SP}+${DATE}\\]${SP}*(.*)$`)

// "<Media omitted>" / "image omitted" etc. — the placeholder a media-free export leaves behind.
const MEDIA_OMITTED_RE =
  /^(?:<media omitted>|(?:image|video|audio|gif|sticker|document|contact card) omitted)$/i
// Bare media-kind labels WhatsApp Web/Desktop puts in place of a media message when you "copy"
// (case-sensitive so a casual "video" text message isn't misclassified).
const MEDIA_LABEL_RE = /^(?:Video|Photo|GIF|Sticker|Audio|Voice message|Document|Contact card)$/
// iOS "Export with media": ‎<attached: 00000042-PHOTO-2026-05-12.jpg>
const ATTACHED_IOS_RE = /<attached:\s*(.+?)>/i
// Android "Export with media":  IMG-20260512-WA0001.jpg (file attached)
const ATTACHED_ANDROID_RE = /^(\S+\.\S+)\s+\(file attached\)$/i

interface HeaderMatch {
  d1: number
  d2: number
  year: number
  hour: number
  min: number
  sec: number
  ampm: 'A' | 'P' | null
  rest: string
}

function buildHeader(p: {
  d1: string
  d2: string
  year: string
  hour: string
  min: string
  sec?: string
  ampm?: string
  rest?: string
}): HeaderMatch {
  const yearRaw = parseInt(p.year, 10)
  return {
    d1: parseInt(p.d1, 10),
    d2: parseInt(p.d2, 10),
    year: yearRaw < 100 ? 2000 + yearRaw : yearRaw,
    hour: parseInt(p.hour, 10),
    min: parseInt(p.min, 10),
    sec: p.sec ? parseInt(p.sec, 10) : 0,
    ampm: p.ampm ? (p.ampm.toUpperCase() as 'A' | 'P') : null,
    rest: p.rest ?? '',
  }
}

function matchHeader(line: string): HeaderMatch | null {
  // DATE-first formats (groups: 1-3 = date, 4-7 = time, 8 = rest)
  const dateFirst = line.match(IOS_RE) ?? line.match(ANDROID_RE)
  if (dateFirst) {
    return buildHeader({
      d1: dateFirst[1],
      d2: dateFirst[2],
      year: dateFirst[3],
      hour: dateFirst[4],
      min: dateFirst[5],
      sec: dateFirst[6],
      ampm: dateFirst[7],
      rest: dateFirst[8],
    })
  }
  // TIME-first format (groups: 1-4 = time, 5-7 = date, 8 = rest)
  const timeFirst = line.match(WEB_COPY_RE)
  if (timeFirst) {
    return buildHeader({
      hour: timeFirst[1],
      min: timeFirst[2],
      sec: timeFirst[3],
      ampm: timeFirst[4],
      d1: timeFirst[5],
      d2: timeFirst[6],
      year: timeFirst[7],
      rest: timeFirst[8],
    })
  }
  return null
}

function splitSender(rest: string): { senderName: string | null; content: string } {
  const idx = rest.indexOf(': ')
  if (idx === -1) return { senderName: null, content: rest.trim() }
  const name = rest.slice(0, idx).trim()
  if (!name || name.length > 60 || /[.!?]$/.test(name)) {
    return { senderName: null, content: rest.trim() }
  }
  return { senderName: name, content: rest.slice(idx + 2) }
}

function to24h(hour: number, ampm: 'A' | 'P' | null): number {
  if (ampm === null) return hour
  if (ampm === 'P') return hour === 12 ? 12 : hour + 12
  return hour === 12 ? 0 : hour
}

interface RawMsg {
  header: HeaderMatch
  senderName: string | null
  content: string
}

export function parseWhatsAppExport(rawContent: string): WhatsAppParseResult {
  const empty: WhatsAppParseResult = {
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
    noise: { count: 0, lines: [] },
  }

  const text = (rawContent ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  if (!text.trim()) return empty

  const lines = text.split('\n')
  const raw: RawMsg[] = []
  const noiseLines: string[] = []

  for (const originalLine of lines) {
    const line = originalLine.replace(MARKS, '')
    const header = matchHeader(line)
    if (header) {
      const { senderName, content } = splitSender(header.rest)
      raw.push({ header, senderName, content })
    } else if (raw.length > 0) {
      raw[raw.length - 1].content += '\n' + line
    } else if (originalLine.trim()) {
      noiseLines.push(originalLine)
    }
  }

  let dayIsFirst = true
  let ambiguous = true
  for (const r of raw) {
    if (r.header.d1 > 12) {
      dayIsFirst = true
      ambiguous = false
      break
    }
    if (r.header.d2 > 12) {
      dayIsFirst = false
      ambiguous = false
      break
    }
  }
  if (ambiguous && raw.length > 1) {
    // All day/month values are <= 12, so the order is genuinely ambiguous.
    // Pick whichever reading yields the more compact date span — a chat snippet
    // is far likelier to cover a handful of days than the same day across months.
    const span = (dFirst: boolean) => {
      const ms = raw.map((r) => {
        const day = dFirst ? r.header.d1 : r.header.d2
        const month = dFirst ? r.header.d2 : r.header.d1
        return Date.UTC(r.header.year, month - 1, day)
      })
      return Math.max(...ms) - Math.min(...ms)
    }
    dayIsFirst = span(true) <= span(false)
  }

  const warnings: ParseWarning[] = []
  if (ambiguous && raw.length > 0) {
    warnings.push({
      type: 'TRUNCATED_CONTENT',
      severity: 'INFO',
      message: `Date order was ambiguous in this paste — assumed ${
        dayIsFirst ? 'day/month/year' : 'month/day/year'
      }. Check a few timestamps in the review list.`,
    })
  }

  function toIso(h: HeaderMatch): string {
    const day = dayIsFirst ? h.d1 : h.d2
    const month = dayIsFirst ? h.d2 : h.d1
    const hour = to24h(h.hour, h.ampm)
    return new Date(Date.UTC(h.year, month - 1, day, hour, h.min, h.sec)).toISOString()
  }

  const messages: ParsedMessage[] = []
  for (const r of raw) {
    if (r.senderName === null) {
      noiseLines.push(`[${toIso(r.header)}] ${r.content}`)
      continue
    }
    const trimmed = r.content.replace(MARKS, '')
    const contentLines = trimmed.split('\n')
    const firstLine = contentLines[0].trim()
    const attachedIos = firstLine.match(ATTACHED_IOS_RE)
    const attachedAndroid = firstLine.match(ATTACHED_ANDROID_RE)
    const attachedFilename = attachedIos?.[1].trim() ?? attachedAndroid?.[1].trim() ?? null
    const isMedia =
      !!attachedFilename || MEDIA_OMITTED_RE.test(firstLine) || MEDIA_LABEL_RE.test(firstLine)
    let content = trimmed
    if (isMedia) {
      const caption = contentLines.slice(1).join('\n').trim()
      content = caption || attachedFilename || firstLine
    }
    const msg: ParsedMessage = {
      senderName: r.senderName,
      content,
      sentAt: toIso(r.header),
      confidence: 'HIGH',
      platform: 'WHATSAPP',
      messageType: isMedia ? 'FILE' : 'TEXT',
    }
    if (attachedFilename) msg.attachmentRefs = [attachedFilename]
    messages.push(msg)
  }

  const participants = Array.from(new Set(messages.map((m) => m.senderName)))
  const sentAts = messages.map((m) => m.sentAt).filter((s): s is string => !!s)

  return {
    messages,
    detectedMeetings: [],
    detectedCredentials: [],
    detectedGig: null,
    detectedBriefs: [],
    warnings,
    actionPrompts: [],
    stats: {
      count: messages.length,
      participants,
      dateRange: { start: sentAts[0] ?? null, end: sentAts[sentAts.length - 1] ?? null },
      confidenceCounts: { high: messages.length, medium: 0, low: 0 },
    },
    noise: { count: noiseLines.length, lines: noiseLines },
  }
}
