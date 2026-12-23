import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { type ChatWireMessage } from '@agencyos/types'
import {
  CHAT_FEATURE_MATRIX,
  chatFeatureMatrixWireMessage,
} from '@/shared/lib/chat-feature-fixtures'
import { buildChatMessageRenderModel } from './chat-message-render-model'
import { MessageMarkdown } from './message-markdown'
import type { ChatMessage, ChatUser } from '@/shared/lib/chat-store'

vi.mock('./mention-chip', () => ({
  MentionChip: ({ user }: { user: ChatUser }) => {
    const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ')
    return <span data-mention-chip={`@${fullName}`}>@{fullName}</span>
  },
}))

const members = [
  {
    isOnline: true,
    user: {
      id: CHAT_FEATURE_MATRIX.senderId,
      firstName: 'Ayesha',
      lastName: 'Kerr',
      avatarUrl: null,
    },
  },
]

function messageFromWire(wire: ChatWireMessage): ChatMessage {
  return {
    id: wire.id,
    conversationId: wire.conversationId,
    serverSeq: wire.serverSeq,
    updatedSeq: wire.updatedSeq,
    clientMessageId: wire.clientMessageId,
    senderId: wire.senderId,
    content: wire.content,
    messageType: wire.messageType,
    sentAt: wire.sentAt,
    isEdited: wire.isEdited,
    editedAt: wire.editedAt,
    deletedAt: wire.deletedAt,
    parentMessageId: wire.parentMessageId,
    threadReplyCount: wire.threadReplyCount,
    threadUnreadCount: 1,
    lastThreadReplyAt: wire.lastThreadReplyAt,
    latestThreadReply: wire.latestThreadReply
      ? {
          sentAt: wire.latestThreadReply.sentAt,
          sender: wire.latestThreadReply.sender
            ? {
                ...wire.latestThreadReply.sender,
                firstName: wire.latestThreadReply.sender.firstName ?? '',
                lastName: wire.latestThreadReply.sender.lastName ?? '',
              }
            : null,
        }
      : null,
    isPinned: wire.isPinned,
    metadata: wire.metadata,
    sender: {
      id: CHAT_FEATURE_MATRIX.senderId,
      firstName: 'Ayesha',
      lastName: 'Kerr',
      avatarUrl: null,
    },
    references: wire.references as ChatMessage['references'],
    reactions: [
      {
        id: 'reaction-1',
        messageId: wire.id,
        userId: CHAT_FEATURE_MATRIX.senderId,
        emoji: CHAT_FEATURE_MATRIX.reactionEmoji,
        user: { id: CHAT_FEATURE_MATRIX.senderId, firstName: 'Ayesha', lastName: 'Kerr' },
      },
      {
        id: 'reaction-2',
        messageId: wire.id,
        userId: 'user-2',
        emoji: CHAT_FEATURE_MATRIX.reactionEmoji,
        user: { id: 'user-2', firstName: 'Bilal', lastName: 'Mir' },
      },
    ],
  }
}

describe('buildChatMessageRenderModel', () => {
  it.each([undefined, null])(
    'renders a system message with missing reactions (%s)',
    (reactions) => {
      const message = {
        ...messageFromWire(chatFeatureMatrixWireMessage),
        content: '',
        messageType: 'SYSTEM',
        metadata: { title: 'Login broken' },
        reactions,
      } as unknown as ChatMessage

      const model = buildChatMessageRenderModel(message)

      expect(model.reactionGroups).toEqual({})
      expect(model.senderName).toBe('Ayesha Kerr')
    },
  )

  it('keeps every rich feature visible for a server-confirmed web message', () => {
    const model = buildChatMessageRenderModel(messageFromWire(chatFeatureMatrixWireMessage), {
      currentUserId: CHAT_FEATURE_MATRIX.senderId,
    })

    expect(model).toMatchObject({
      senderName: 'Ayesha Kerr',
      isPending: false,
      isErrored: false,
      isPinned: true,
      canShowThread: true,
      threadLabel: '1 new reply',
      threadReplyCount: 2,
      latestThreadReply: chatFeatureMatrixWireMessage.latestThreadReply ?? null,
      attachments: [
        {
          fileId: 'image-1',
          fileName: 'diagram.png',
          kind: 'image',
          previewUrl: 'https://cdn.example/diagram-preview.png',
        },
        { fileId: 'file-1', fileName: 'roadmap.pdf', kind: 'file' },
        {
          fileId: 'gif-1',
          fileName: 'celebrate.gif',
          kind: 'gif',
          previewUrl: 'https://cdn.example/celebrate.gif',
        },
      ],
      reactionGroups: {
        [CHAT_FEATURE_MATRIX.reactionEmoji]: {
          count: 2,
          hasOwn: true,
          glyph: '✅',
        },
      },
      references: [
        { type: 'doc', id: 'doc-1' },
        { type: 'task', id: 'task-1' },
      ],
    })
  })

  it('identifies one linked main-timeline appearance for a cross-posted reply', () => {
    const message = messageFromWire({
      ...chatFeatureMatrixWireMessage,
      alsoSendToMain: true,
      parentMessage: {
        id: CHAT_FEATURE_MATRIX.parentMessageId,
        content: 'Original client question',
        sender: {
          id: 'user-2',
          firstName: 'Bilal',
          lastName: 'Mir',
          avatarUrl: null,
        },
      },
    })
    message.alsoSendToMain = true
    message.parentMessage = {
      id: CHAT_FEATURE_MATRIX.parentMessageId,
      content: 'Original client question',
      sender: { id: 'user-2', firstName: 'Bilal', lastName: 'Mir' },
    }

    expect(buildChatMessageRenderModel(message)).toMatchObject({
      isMainTimelineThreadReply: true,
      parentPreviewText: 'Original client question',
      parentSenderName: 'Bilal Mir',
    })
  })
})

describe('MessageMarkdown', () => {
  it('rewrites legacy Ghazi task links to the canonical task route', () => {
    const taskId = '123e4567-e89b-42d3-a456-426614174001'
    const html = renderToStaticMarkup(
      <MessageMarkdown content={`[Open task](/tasks?taskId=${taskId})`} />,
    )

    expect(html).toContain(`href="/tasks/${taskId}"`)
    expect(html).not.toContain('/tasks?taskId=')
  })

  it('renders structured messages semantically without forcing soft line breaks', () => {
    const html = renderToStaticMarkup(
      <MessageMarkdown
        content={`## Client issues

First line
continues here.

### Login

- Customer is blocked
  - API returns \`500\`

> Follow up today.

[Open incident](https://example.com)

| Route | Status |
| --- | --- |
| /api/login | 500 |

\`\`\`
not authorized
\`\`\``}
      />,
    )

    expect(html).toContain('<h2')
    expect(html).toContain('<h3')
    expect(html).toContain('<p')
    expect(html).toContain('<ul')
    expect(html.match(/<ul/g)).toHaveLength(2)
    expect(html).toContain('<blockquote')
    expect(html).toContain('<a href="https://example.com"')
    expect(html).toContain('<table')
    expect(html).toContain('<pre')
    expect(html).toContain('<pre class=')
    expect(html).toContain('not authorized')
    expect(html).not.toContain('First line<br/>continues here.')
  })

  it('preserves legacy plain-text newlines without rewriting Markdown', () => {
    const html = renderToStaticMarkup(<MessageMarkdown content={'First line\nSecond line'} />)

    expect(html).toContain('whitespace-pre-wrap')
    expect(html).toContain('First line\nSecond line')
    expect(html).not.toContain('<br/>')
  })

  it('renders intentional Markdown line breaks without preserving the source newline twice', () => {
    const html = renderToStaticMarkup(
      <MessageMarkdown content={'First line  \nSecond line  \nThird line'} />,
    )

    expect(html).not.toContain('whitespace-pre-wrap')
    expect(html.match(/<br\/>/g)).toHaveLength(2)
  })

  it('renders formatted text, mention chips, broadcast chips, and reference chips from the shared fixture', () => {
    const html = renderToStaticMarkup(
      <MessageMarkdown
        content={CHAT_FEATURE_MATRIX.formattedContent}
        mentions={CHAT_FEATURE_MATRIX.mentions}
        members={members}
      />,
    )

    expect(html).toContain('<strong class="font-semibold">Ship</strong>')
    expect(html).toContain('<em>today</em>')
    expect(html).toContain('<code class="bg-surface/80')
    expect(html).toContain('safe retry')
    expect(html).toContain('data-mention-chip="@Ayesha Kerr"')
    expect(html).toContain('@here')
    expect(html).toContain('Launch Spec')
    expect(html).toContain('QA Checklist')
  })

  it('renders a structured single-name mention without a trailing space', () => {
    const ghazi = {
      isOnline: true,
      user: {
        id: 'ghazi',
        firstName: 'Ghazi',
        lastName: '',
        avatarUrl: null,
      },
    }

    const html = renderToStaticMarkup(
      <MessageMarkdown
        content="@Ghazi summarize this project"
        mentions={{ userIds: ['ghazi'], everyone: false, here: false }}
        members={[ghazi]}
      />,
    )

    expect(html).toContain('data-mention-chip="@Ghazi"')
    expect(html).not.toContain('**@Ghazi **')
  })

  it('matches the longest structured mention name first', () => {
    const overlappingMembers = [
      {
        isOnline: true,
        user: {
          id: 'ann',
          firstName: 'Ann',
          lastName: '',
          avatarUrl: null,
        },
      },
      {
        isOnline: true,
        user: {
          id: 'ann-lee',
          firstName: 'Ann',
          lastName: 'Lee',
          avatarUrl: null,
        },
      },
    ]

    const html = renderToStaticMarkup(
      <MessageMarkdown
        content="Ask @Ann Lee, then notify @Ann"
        mentions={{ userIds: ['ann', 'ann-lee'], everyone: false, here: false }}
        members={overlappingMembers}
      />,
    )

    expect(html).toContain('data-mention-chip="@Ann Lee"')
    expect(html).toContain('data-mention-chip="@Ann"')
  })
})
