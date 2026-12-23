import { describe, it, expect } from 'vitest'
import { parseWhatsAppExport } from './import.whatsapp-parser'

describe('parseWhatsAppExport', () => {
  it('parses iOS bracketed 24-hour format', () => {
    const raw = [
      '[13/05/2026, 14:30:21] John Doe: Hey, are we still on for the call?',
      '[13/05/2026, 14:31:05] Me: Yes — 3pm works.',
    ].join('\n')

    const result = parseWhatsAppExport(raw)

    expect(result.messages).toHaveLength(2)
    expect(result.messages[0]).toMatchObject({
      senderName: 'John Doe',
      content: 'Hey, are we still on for the call?',
      platform: 'WHATSAPP',
      confidence: 'HIGH',
      messageType: 'TEXT',
    })
    expect(result.messages[0].sentAt).toBe('2026-05-13T14:30:21.000Z')
    expect(result.messages[1].senderName).toBe('Me')
    expect(result.stats.count).toBe(2)
    expect(result.stats.participants.sort()).toEqual(['John Doe', 'Me'])
    expect(result.stats.dateRange.start).toBe('2026-05-13T14:30:21.000Z')
    expect(result.detectedGig).toBeNull()
    expect(result.warnings).toEqual([])
    expect(result.noise).toEqual({ count: 0, lines: [] })
  })

  it('parses Android dashed format, 24-hour', () => {
    const raw = ['12/05/2026, 14:30 - John Doe: First line', '13/05/2026, 09:05 - Me: Reply'].join(
      '\n',
    )
    const result = parseWhatsAppExport(raw)
    expect(result.messages).toHaveLength(2)
    expect(result.messages[0]).toMatchObject({ senderName: 'John Doe', content: 'First line' })
    expect(result.messages[0].sentAt).toBe('2026-05-12T14:30:00.000Z')
    expect(result.messages[1].sentAt).toBe('2026-05-13T09:05:00.000Z')
  })

  it('parses 12-hour times with AM/PM (iOS and Android)', () => {
    expect(parseWhatsAppExport('[5/6/26, 2:30:00 PM] John: pm').messages[0].sentAt).toBe(
      '2026-06-05T14:30:00.000Z',
    )
    expect(parseWhatsAppExport('[5/6/26, 12:01:00 AM] John: midnight').messages[0].sentAt).toBe(
      '2026-06-05T00:01:00.000Z',
    )
    expect(parseWhatsAppExport('5/6/26, 2:30 PM - John: pm').messages[0].sentAt).toBe(
      '2026-06-05T14:30:00.000Z',
    )
    expect(parseWhatsAppExport('5/6/26, 12:30 PM - John: noon').messages[0].sentAt).toBe(
      '2026-06-05T12:30:00.000Z',
    )
  })

  it('parses the WhatsApp Web / Desktop "copy messages" format ([time, date])', () => {
    const raw = [
      '[8:09 AM, 5/2/2026] Frank Northwind: This month',
      '[2:00 PM, 5/2/2026] Henry Brooks: yes will do it',
      '[5:03 PM, 5/6/2026] Jane Rowe PM: Video',
      '@Frank Northwind the issue has been resolved.',
      '[10:51 PM, 5/12/2026] Jane Rowe PM: Lemme know if you are comfortable.',
    ].join('\n')
    const result = parseWhatsAppExport(raw)
    expect(result.messages).toHaveLength(4)
    expect(result.messages[0]).toMatchObject({
      senderName: 'Frank Northwind',
      content: 'This month',
      platform: 'WHATSAPP',
    })
    // ambiguous day/month, but month-first gives a 10-day span vs a 10-month span → month-first wins
    expect(result.messages[0].sentAt).toBe('2026-05-02T08:09:00.000Z')
    expect(result.messages[1].sentAt).toBe('2026-05-02T14:00:00.000Z')
    // a "Video" copy-placeholder with a caption → FILE message, content is just the caption
    expect(result.messages[2]).toMatchObject({
      messageType: 'FILE',
      content: '@Frank Northwind the issue has been resolved.',
    })
    expect(result.messages[3].sentAt).toBe('2026-05-12T22:51:00.000Z')
    expect(result.stats.participants.sort()).toEqual([
      'Frank Northwind',
      'Henry Brooks',
      'Jane Rowe PM',
    ])
    expect(result.warnings).toHaveLength(1)
    expect(result.warnings[0].message).toContain('month/day/year')
  })

  it('accumulates multi-line message bodies', () => {
    const raw = [
      '[12/05/2026, 14:30:00] John: Line one',
      'Line two',
      'Line three',
      '[12/05/2026, 14:31:00] Me: Single line',
    ].join('\n')
    const result = parseWhatsAppExport(raw)
    expect(result.messages).toHaveLength(2)
    expect(result.messages[0].content).toBe('Line one\nLine two\nLine three')
  })

  it('flags media placeholders as FILE messages', () => {
    const raw = [
      '[12/05/2026, 14:30:00] John: ‎<Media omitted>',
      '[12/05/2026, 14:31:00] John: ‎<attached: 00000042-PHOTO-2026-05-12.jpg>',
      '12/05/2026, 14:32 - John: image omitted',
      '[13/05/2026, 14:33:00] John: Video',
      '[13/05/2026, 14:34:00] John: video',
      '13/05/2026, 14:35 - John: IMG-20260513-WA0001.jpg (file attached)',
    ].join('\n')
    const result = parseWhatsAppExport(raw)
    expect(result.messages[0].messageType).toBe('FILE')
    expect(result.messages[1].messageType).toBe('FILE')
    expect(result.messages[1].attachmentRefs).toEqual(['00000042-PHOTO-2026-05-12.jpg'])
    expect(result.messages[1].content).toBe('00000042-PHOTO-2026-05-12.jpg')
    expect(result.messages[2].messageType).toBe('FILE')
    expect(result.messages[3]).toMatchObject({ messageType: 'FILE', content: 'Video' })
    // lowercase "video" is a plausible real message — not misclassified
    expect(result.messages[4]).toMatchObject({ messageType: 'TEXT', content: 'video' })
    // Android "(file attached)" form
    expect(result.messages[5]).toMatchObject({
      messageType: 'FILE',
      content: 'IMG-20260513-WA0001.jpg',
    })
    expect(result.messages[5].attachmentRefs).toEqual(['IMG-20260513-WA0001.jpg'])
  })

  it('keeps deleted-message lines as TEXT messages', () => {
    const raw = [
      '[12/05/2026, 14:30:00] John: This message was deleted',
      '[12/05/2026, 14:31:00] Me: You deleted this message',
    ].join('\n')
    const result = parseWhatsAppExport(raw)
    expect(result.messages).toHaveLength(2)
    expect(result.messages[0]).toMatchObject({
      messageType: 'TEXT',
      content: 'This message was deleted',
    })
  })

  it('routes system lines (no sender) into noise, not messages', () => {
    const raw = [
      'WhatsApp Chat with John Doe',
      '[12/05/2026, 14:30:00] ‎Messages and calls are end-to-end encrypted. Tap to learn more.',
      '[12/05/2026, 14:31:00] ‎John Doe created group "Project X"',
      '[12/05/2026, 14:32:00] John Doe: actual message',
      '[12/05/2026, 14:33:00] ‎You changed the subject from "Project X" to "Project Y"',
    ].join('\n')
    const result = parseWhatsAppExport(raw)
    expect(result.messages).toHaveLength(1)
    expect(result.messages[0].content).toBe('actual message')
    expect(result.noise.count).toBe(4)
  })

  it('uses day-first when a day value exceeds 12, no warning', () => {
    const result = parseWhatsAppExport('[13/05/2026, 10:00:00] John: hi')
    expect(result.messages[0].sentAt).toBe('2026-05-13T10:00:00.000Z')
    expect(result.warnings).toEqual([])
  })

  it('uses month-first when only the second value exceeds 12, no warning', () => {
    const result = parseWhatsAppExport('[5/13/26, 10:00:00 AM] John: hi')
    expect(result.messages[0].sentAt).toBe('2026-05-13T10:00:00.000Z')
    expect(result.warnings).toEqual([])
  })

  it('defaults to day-first and warns when ambiguous', () => {
    const result = parseWhatsAppExport('[5/6/2026, 10:00:00] John: hi')
    expect(result.messages[0].sentAt).toBe('2026-06-05T10:00:00.000Z')
    expect(result.warnings).toHaveLength(1)
    expect(result.warnings[0].severity).toBe('INFO')
  })

  it('returns an empty result for blank input', () => {
    const result = parseWhatsAppExport('   \n  \n')
    expect(result.messages).toEqual([])
    expect(result.stats.count).toBe(0)
    expect(result.noise).toEqual({ count: 0, lines: [] })
  })
})
