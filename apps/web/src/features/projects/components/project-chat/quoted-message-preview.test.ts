import { describe, expect, it } from 'vitest'
import type { QuotedMessage } from '@/shared/lib/chat-store-types'
import { quotePreviewText, quoteSenderName } from './quoted-message-preview'

const base: QuotedMessage = {
  id: 'message-1',
  content: 'Ship it',
  senderId: 'user-1',
  sender: { id: 'user-1', firstName: 'Ayesha', lastName: 'Kerr' },
}

describe('quoteSenderName', () => {
  it('says "You" for the current user', () => {
    expect(quoteSenderName(base, 'user-1')).toBe('You')
  })

  it('uses the full name for everyone else', () => {
    expect(quoteSenderName(base, 'user-2')).toBe('Ayesha Kerr')
  })

  it('falls back to the external sender name', () => {
    expect(
      quoteSenderName({ ...base, sender: null, externalSenderName: 'Client Bob' }, 'user-2'),
    ).toBe('Client Bob')
  })
})

describe('quotePreviewText', () => {
  it('flattens markdown and whitespace to one line', () => {
    expect(quotePreviewText({ ...base, content: '**bold**\n\nnext  line' })).toBe('bold next line')
  })

  it('keeps link text and drops the url', () => {
    expect(quotePreviewText({ ...base, content: 'see [the spec](https://x.dev/a)' })).toBe(
      'see the spec',
    )
  })

  it('describes an image-only message', () => {
    expect(
      quotePreviewText({
        ...base,
        content: '',
        metadata: { files: [{ fileName: 'a.png', mimeType: 'image/png' }] },
      }),
    ).toBe('Photo')
  })

  it('counts multiple attachments', () => {
    expect(
      quotePreviewText({
        ...base,
        content: '',
        metadata: { files: [{ mimeType: 'image/png' }, { mimeType: 'image/png' }] },
      }),
    ).toBe('2 attachments')
  })

  it('reports a deleted original instead of its old text', () => {
    expect(quotePreviewText({ ...base, deletedAt: '2026-09-01T00:00:00.000Z' })).toBe(
      'Message deleted',
    )
  })
})
