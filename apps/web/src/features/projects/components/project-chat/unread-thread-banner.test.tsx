// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import * as overlays from './chat-overlays'

describe('unread thread banner', () => {
  it('shows persistent reply and thread counts', () => {
    const UnreadThreadBanner = (
      overlays as unknown as {
        UnreadThreadBanner?: (props: {
          replyCount: number
          threadCount: number
          onClick: () => void
        }) => React.ReactNode
      }
    ).UnreadThreadBanner

    expect(UnreadThreadBanner).toBeTypeOf('function')
    if (!UnreadThreadBanner) return
    const html = renderToStaticMarkup(
      <UnreadThreadBanner replyCount={4} threadCount={2} onClick={() => undefined} />,
    )

    expect(html).toContain('4 unread replies in 2 threads')
  })
})
