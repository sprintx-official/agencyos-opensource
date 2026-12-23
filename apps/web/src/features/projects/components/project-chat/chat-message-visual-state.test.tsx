import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { getChatMessageVisualStateClasses } from './chat-message-visual-state'
import { MessageContinuationTimestamp } from './message-continuation-timestamp'

describe('chat message visual state', () => {
  it('adds a subtle full-row hover background to ordinary messages', () => {
    expect(getChatMessageVisualStateClasses({ highlighted: false, isErrored: false })).toContain(
      'hover:bg-warm/30',
    )
  })

  it.each([
    [{ highlighted: true, isErrored: false }, 'bg-yellow-100/60'],
    [{ highlighted: false, isErrored: true }, 'bg-red-50/40'],
    [{ highlighted: false, threadOpen: true, isErrored: false }, 'bg-warm/60'],
  ])('preserves the semantic background for %o', (state, background) => {
    const classes = getChatMessageVisualStateClasses(state)
    expect(classes).toContain(background)
    expect(classes).not.toContain('hover:bg-warm/30')
  })

  it('keeps a continuation timestamp on one line', () => {
    const html = renderToStaticMarkup(<MessageContinuationTimestamp sentAt="2026-08-21T11:38:00" />)
    expect(html).toContain('whitespace-nowrap')
    expect(html).toContain('11:38 AM')
  })
})
