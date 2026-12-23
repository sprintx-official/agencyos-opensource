import { beforeEach, describe, expect, it } from 'vitest'
import type { ChatMessage } from '@/shared/lib/chat-store'
import { messageToTaskDraft, useMessageToTaskStore } from './message-to-task-store'

function message(overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: 'message-1',
    conversationId: 'conversation-1',
    senderId: 'user-1',
    content: 'Prepare launch',
    messageType: 'TEXT',
    sentAt: '2026-08-20T10:00:00.000Z',
    sender: {
      id: 'user-1',
      firstName: 'Test',
      lastName: 'User',
    },
    reactions: [],
    ...overrides,
  }
}

beforeEach(() => {
  useMessageToTaskStore.setState({ isOpen: false, draft: null })
})

describe('messageToTaskDraft', () => {
  it('converts formatted message Markdown into task editor HTML', () => {
    const draft = messageToTaskDraft(
      message({
        content: [
          '## **The basic shape**',
          '',
          'Almost every strong bug title follows one simple shape:',
          '',
          '> ***\\[What broke\\] on \\[where\\] when \\[condition\\]***',
          '',
          'Here is that shape in action:',
          '',
          '- Save button does nothing',
          '- Total shows 0.00',
        ].join('\n'),
      }),
    )

    expect(draft.description).toBe(
      [
        '<h2><strong>The basic shape</strong></h2>',
        '<p>Almost every strong bug title follows one simple shape:</p>',
        '<blockquote><p><strong><em>[What broke] on [where] when [condition]</em></strong></p></blockquote>',
        '<p>Here is that shape in action:</p>',
        '<ul><li><p>Save button does nothing</p></li><li><p>Total shows 0.00</p></li></ul>',
      ].join(''),
    )
  })

  it('safely maps message content, project, and files into a task draft', () => {
    const draft = messageToTaskDraft(
      message({
        content: `<script>alert("x") & 'y'</script>\nSecond line`,
        metadata: {
          files: [
            {
              fileId: 'file-1',
              fileName: 'brief.pdf',
              fileSize: 42,
              mimeType: 'application/pdf',
            },
          ],
        },
      }),
      'project-1',
    )

    expect(draft).toEqual({
      description:
        '<p>&lt;script&gt;alert(&quot;x&quot;) &amp; &#39;y&#39;&lt;/script&gt;<br>Second line</p>',
      projectId: 'project-1',
      attachments: [
        {
          id: 'file-1',
          fileName: 'brief.pdf',
          fileSize: 42,
          mimeType: 'application/pdf',
        },
      ],
    })
  })
})

describe('useMessageToTaskStore', () => {
  it('opens from a message and clears the draft when closed', () => {
    useMessageToTaskStore.getState().open(message(), 'project-1')

    expect(useMessageToTaskStore.getState()).toMatchObject({
      isOpen: true,
      draft: {
        description: '<p>Prepare launch</p>',
        projectId: 'project-1',
        attachments: [],
      },
    })

    useMessageToTaskStore.getState().close()

    expect(useMessageToTaskStore.getState()).toMatchObject({ isOpen: false, draft: null })
  })
})
