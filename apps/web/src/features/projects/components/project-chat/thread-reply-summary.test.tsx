// @vitest-environment jsdom

import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { ThreadReplySummary } from './thread-reply-summary'

const now = new Date('2026-08-21T18:30:00+05:00')

describe('ThreadReplySummary', () => {
  it('shows the latest replier and a contextual timestamp for one reply', () => {
    const html = renderToStaticMarkup(
      <ThreadReplySummary
        replyCount={1}
        unreadCount={0}
        latestReply={{
          sentAt: '2026-08-21T18:11:00+05:00',
          sender: {
            id: 'user-2',
            firstName: 'Maya',
            lastName: 'Avery',
            avatarUrl: 'avatar',
          },
        }}
        onOpen={vi.fn()}
        now={now}
      />,
    )

    expect(html).toContain('1 reply')
    expect(html).toContain('Today at 6:11 PM')
    expect(html).toContain('title="Maya Avery"')
    expect(html).toContain('w-full max-w-xl')
    expect(html).toContain('min-h-9')
    expect(html).toContain('text-xs')
    expect(html).toContain('h-5 w-5 rounded-lg')
    expect(html).not.toContain('rounded-full')
    expect(html).toContain('cursor-pointer')
    expect(html).toContain('hover:border-border')
    expect(html).toContain('hover:bg-white')
    expect(html).toContain('relative z-10')
    expect(html).not.toContain('shadow-sm')
    expect(html).toContain('View thread')
    expect(html).toContain('group-hover/thread:inline')
    expect(html).toContain('aria-hidden="true"')
    expect(html).not.toContain('data-testid="thread-connector"')
    expect(html.match(/<button/g)).toHaveLength(1)
  })

  it('uses last-reply language for multiple replies', () => {
    const html = renderToStaticMarkup(
      <ThreadReplySummary
        replyCount={2}
        unreadCount={0}
        latestReply={{ sentAt: '2026-08-21T18:10:00+05:00', sender: null }}
        onOpen={vi.fn()}
        now={now}
      />,
    )

    expect(html).toContain('2 replies')
    expect(html).toContain('Last reply today at 6:10 PM')
  })

  it('keeps the summary useful when latest-replier data is unavailable', () => {
    const html = renderToStaticMarkup(
      <ThreadReplySummary
        replyCount={1}
        unreadCount={0}
        latestReply={null}
        fallbackReplyAt="2026-08-21T18:11:00+05:00"
        onOpen={vi.fn()}
        now={now}
      />,
    )

    expect(html).toContain('1 reply')
    expect(html).toContain('Today at 6:11 PM')
  })
})
