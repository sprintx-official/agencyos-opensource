import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ThreadConnectedBody } from './thread-connected-body'

describe('ThreadConnectedBody', () => {
  it('keeps long message content and its reply summary on one connector track', () => {
    const html = renderToStaticMarkup(
      <ThreadConnectedBody hasReplies>
        <div data-testid="long-message-content">Long message and reference card</div>
        <button type="button" data-testid="reply-summary">
          1 reply
        </button>
      </ThreadConnectedBody>,
    )

    const connectorIndex = html.indexOf('data-testid="thread-connector"')
    const contentIndex = html.indexOf('data-testid="long-message-content"')
    const summaryIndex = html.indexOf('data-testid="reply-summary"')

    expect(html).toContain('data-thread-connected-body="true"')
    expect(connectorIndex).toBeGreaterThan(-1)
    expect(contentIndex).toBeGreaterThan(connectorIndex)
    expect(summaryIndex).toBeGreaterThan(contentIndex)
  })

  it('does not draw a connector for messages without replies', () => {
    const html = renderToStaticMarkup(
      <ThreadConnectedBody hasReplies={false}>Message without replies</ThreadConnectedBody>,
    )

    expect(html).not.toContain('data-testid="thread-connector"')
  })
})
