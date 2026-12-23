import { beforeEach, describe, expect, it, vi } from 'vitest'
const db = vi.hoisted(() => ({
  conversation: { findUnique: vi.fn(), count: vi.fn(), findMany: vi.fn() },
  account: { findFirst: vi.fn() },
  message: { count: vi.fn(), findMany: vi.fn(), findFirst: vi.fn() },
  deliverable: { findFirst: vi.fn() },
  task: { count: vi.fn(), findMany: vi.fn() },
  attachment: { count: vi.fn(), groupBy: vi.fn(), findMany: vi.fn() },
  doc: { count: vi.fn(), findMany: vi.fn() },
  meeting: { count: vi.fn(), findMany: vi.fn() },
}))
vi.mock('../../../shared/lib/prisma', () => ({ prisma: db }))
vi.mock('../../../shared/access/channel-project-chat-access', () => ({
  canAccessChannelOrProjectChat: vi.fn().mockResolvedValue(true),
}))
vi.mock('../../accounts/accounts.service', () => ({ bdWhereClause: vi.fn().mockReturnValue({}) }))
vi.mock('../../projects/projects.service', () => ({
  projectRoleWhereClause: vi.fn().mockReturnValue({}),
}))
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))
vi.mock('../lib/attachment-presign', () => ({ presignAttachmentUrl: vi.fn() }))
import { getMessagesTool } from './get-messages'
import { getDeliverableSummaryTool } from './get-deliverable-summary'
import { getConversationsTool } from './get-conversations'
import { createAgentReview, suggestAgentReview } from '../../import/import.agent-review'
import { presignAttachmentUrl } from '../lib/attachment-presign'
import { attachmentAccessWhere } from '../lib/attachment-access'

const id = '00000000-0000-4000-8000-000000000001'
const context = {
  userId: id,
  patId: 'pat',
  role: 'OWNER',
  scopes: ['bd:read', 'bd:redact-finance'],
}
const content = 'Build login. Client pays $2,000.'
const suggestion = suggestAgentReview(content, ['Client pays $2,000.'])
const approved = createAgentReview(content, { ...suggestion, approved: true }, id)

beforeEach(() => {
  vi.clearAllMocks()
  db.conversation.findUnique.mockResolvedValue({ id, type: 'IMPORTED', accountId: id })
  db.account.findFirst.mockResolvedValue({ id })
  db.message.count.mockResolvedValue(1)
})

describe('imported content in agent tools', () => {
  it('excludes imported file names from deliverable summaries as well as direct file tools', async () => {
    db.deliverable.findFirst.mockResolvedValue({
      id,
      projectId: id,
      createdAt: new Date(),
      updatedAt: new Date(),
      project: { id, account: { id } },
    })
    for (const model of [db.task, db.attachment, db.doc, db.meeting]) {
      model.count.mockResolvedValue(0)
      model.findMany.mockResolvedValue([])
    }
    db.attachment.groupBy.mockResolvedValue([])
    const result = await getDeliverableSummaryTool.run({ deliverableId: id }, context)
    expect(result.ok).toBe(true)
    expect(db.attachment.findMany.mock.calls[0][0].where).toMatchObject({
      NOT: { message: { conversation: { type: 'IMPORTED' } } },
    })
  })
  it.each([{}, { agentReview: approved }])(
    'protects message bodies and attachments for restricted owner connections',
    async (metadata) => {
      db.message.findMany.mockResolvedValue([
        {
          id,
          content,
          metadata,
          sentAt: new Date(),
          senderType: 'EXTERNAL',
          externalSenderName: 'Client',
          attachments: [{ id, fileName: 'pricing.pdf', storageKey: 'secret', fileSize: 10 }],
        },
      ])
      const result = await getMessagesTool.run({ conversationId: id }, context)
      expect(result.ok).toBe(true)
      expect(JSON.stringify(result)).not.toContain('$2,000')
      expect(JSON.stringify(result)).not.toContain('pricing.pdf')
      expect(presignAttachmentUrl).not.toHaveBeenCalled()
      if (result.ok) {
        expect(result.data).toMatchObject({
          items: [
            {
              body:
                'agentReview' in metadata
                  ? 'Build login. [Commercial details removed.]'
                  : '[Message withheld pending commercial review.]',
              attachments: [],
            },
          ],
        })
      }
    },
  )

  it('filters conversation previews using the same review rules', async () => {
    db.conversation.count.mockResolvedValue(1)
    db.conversation.findMany.mockResolvedValue([
      {
        id,
        type: 'IMPORTED',
        projectId: null,
        updatedAt: new Date(),
        _count: { messages: 1 },
      },
    ])
    db.message.findFirst.mockResolvedValue({
      content,
      metadata: { agentReview: approved },
      sentAt: new Date(),
    })
    const result = await getConversationsTool.run({ accountId: id }, context)
    expect(result.ok).toBe(true)
    expect(JSON.stringify(result)).not.toContain('$2,000')
    expect(JSON.stringify(result)).toContain('[Commercial details removed.]')
  })

  it('blocks imported attachments in direct-read access checks for owners and other roles', () => {
    for (const role of ['OWNER', 'BD']) {
      expect(attachmentAccessWhere({ userId: id, role }, id)).toMatchObject({
        NOT: { message: { conversation: { type: 'IMPORTED' } } },
      })
    }
  })
  it('returns full message content and attachment metadata to a personal owner connection', async () => {
    db.message.findMany.mockResolvedValue([
      {
        id,
        content,
        metadata: {},
        sentAt: new Date(),
        senderType: 'EXTERNAL',
        externalSenderName: 'Client',
        attachments: [{ id, fileName: 'pricing.pdf', storageKey: 'key', fileSize: 10 }],
      },
    ])
    vi.mocked(presignAttachmentUrl).mockResolvedValue('https://files.example.test/pricing.pdf')
    const owner = { ...context, scopes: ['bd:read'] }
    const result = await getMessagesTool.run({ conversationId: id }, owner)
    expect(result.ok).toBe(true)
    expect(JSON.stringify(result)).toContain(content)
    expect(JSON.stringify(result)).toContain('pricing.pdf')
    expect(attachmentAccessWhere(owner, id)).not.toHaveProperty('NOT')
  })
  it('returns full imported conversation previews to a personal owner', async () => {
    db.conversation.count.mockResolvedValue(1)
    db.conversation.findMany.mockResolvedValue([
      {
        id,
        type: 'IMPORTED',
        projectId: null,
        updatedAt: new Date(),
        _count: { messages: 1 },
      },
    ])
    db.message.findFirst.mockResolvedValue({ content, metadata: {}, sentAt: new Date() })
    const result = await getConversationsTool.run(
      { accountId: id },
      { ...context, scopes: ['bd:read'] },
    )
    expect(result.ok).toBe(true)
    expect(JSON.stringify(result)).toContain(content)
  })
})
