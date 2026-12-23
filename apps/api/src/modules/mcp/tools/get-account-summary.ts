import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { prisma } from '../../../shared/lib/prisma'
import { bdWhereClause } from '../../accounts/accounts.service'
import { buildAccountSourceFilters } from '../lib/attachment-scope'
import { importedAttachmentFilter } from '../lib/imported-attachment-policy'
import { countChunks } from '../lib/chunking'
import { agencyOsEntityUrl } from '../lib/app-url'
import { accessibleDocSample } from '../lib/accessible-doc-sample'
import { canSeeFinance } from '../lib/finance-visibility'
import type { FileType } from '@prisma/client'

const inputSchema = z.object({
  accountId: z.string().uuid(),
})

const CONTACT_LIMIT = 10
const PROJECT_LIMIT = 5
const DELIVERABLE_LIMIT = 5
const MEETING_LIMIT = 5
const CONVERSATION_LIMIT = 3
const BRIEF_LIMIT = 3
const DOC_LIMIT = 3

type Input = z.infer<typeof inputSchema>

type Output = {
  account: Record<string, unknown>
  contacts: Record<string, unknown>
  projects: Record<string, unknown>
  deliverables: Record<string, unknown>
  meetings: Record<string, unknown>
  conversations: Record<string, unknown>
  opportunities: Record<string, unknown>
  files: Record<string, unknown>
  docs: Record<string, unknown>
}

export const getAccountSummaryTool = defineTool<Input, Output>({
  name: 'get_account_summary',
  description:
    "One-shot snapshot of an account: account record + samples of contacts, projects, deliverables, meetings, conversations (external/internal), opportunities, files (count + by-type), and docs. Returns counts of everything so you always know how much you didn't see — call the specific list tool for deep dives. This tool never silently truncates: every section has totalCount and hasMore.",
  inputSchema,
  handler: async (input, ctx) => {
    const accessFilter = bdWhereClause(ctx.userId, ctx.role)

    // Gate on access first.
    const account = await prisma.account.findFirst({
      where: { ...accessFilter, id: input.accountId, deletedAt: null },
      include: { salesChannel: { select: { id: true, name: true } } },
    })
    if (!account) return makeError('not_found', 'Account not found or no access')

    const accountId = account.id
    const attachmentWhere = {
      ...importedAttachmentFilter(ctx),
      OR: buildAccountSourceFilters({ id: accountId }, 'all'),
      deletedAt: null,
    }

    const [
      contactsTotal,
      contactsRecent,
      projectsTotal,
      projectsRecent,
      deliverablesTotal,
      deliverablesOpen,
      deliverablesSample,
      meetingsTotal,
      meetingsRecent,
      conversationsExternalTotal,
      conversationsExternalRecent,
      conversationsInternalTotal,
      conversationsInternalRecent,
      opportunitiesTotal,
      opportunitiesRecent,
      filesTotal,
      filesByType,
      docs,
    ] = await Promise.all([
      prisma.accountContact.count({ where: { accountId, deletedAt: null } }),
      prisma.accountContact.findMany({
        where: { accountId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: CONTACT_LIMIT,
      }),
      prisma.project.count({ where: { accountId, deletedAt: null } }),
      prisma.project.findMany({
        where: { accountId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: PROJECT_LIMIT,
        include: {
          members: {
            where: { role: 'LEAD_BUILDER' },
            take: 1,
            include: { user: { select: { id: true, firstName: true, lastName: true } } },
          },
        },
      }),
      prisma.deliverable.count({ where: { project: { accountId }, deletedAt: null } }),
      prisma.deliverable.count({
        where: { project: { accountId }, deletedAt: null, status: { not: 'COMPLETED' } },
      }),
      prisma.deliverable.findMany({
        where: { project: { accountId }, deletedAt: null, status: { not: 'COMPLETED' } },
        orderBy: [{ realDeadline: 'asc' }, { internalDeadline: 'asc' }],
        take: DELIVERABLE_LIMIT,
        include: { project: { select: { id: true, name: true } } },
      }),
      prisma.meeting.count({ where: { accountId, deletedAt: null } }),
      prisma.meeting.findMany({
        where: { accountId, deletedAt: null },
        orderBy: { startTime: 'desc' },
        take: MEETING_LIMIT,
      }),
      prisma.conversation.count({
        where: { accountId, deletedAt: null, type: 'IMPORTED' },
      }),
      prisma.conversation.findMany({
        where: { accountId, deletedAt: null, type: 'IMPORTED' },
        orderBy: { updatedAt: 'desc' },
        take: CONVERSATION_LIMIT,
      }),
      prisma.conversation.count({
        where: { accountId, deletedAt: null, type: 'PROJECT_CHAT' },
      }),
      prisma.conversation.findMany({
        where: { accountId, deletedAt: null, type: 'PROJECT_CHAT' },
        orderBy: { updatedAt: 'desc' },
        take: CONVERSATION_LIMIT,
        include: { project: { select: { id: true, name: true } } },
      }),
      prisma.opportunity.count({
        where: { conversation: { accountId } },
      }),
      prisma.opportunity.findMany({
        where: { conversation: { accountId } },
        orderBy: { postedAt: 'desc' },
        take: BRIEF_LIMIT,
      }),
      // Files count + by-type breakdown across every Attachment link the
      // schema supports: account, project, deliverable, message (chat),
      // task, and doc (e.g. images embedded in scope/notes docs).
      prisma.attachment.count({ where: attachmentWhere }),
      prisma.attachment.groupBy({
        by: ['fileType'],
        where: attachmentWhere,
        _count: { _all: true },
      }),
      accessibleDocSample(
        ctx,
        {
          deletedAt: null,
          OR: [
            { accountId },
            { project: { accountId } },
            { deliverable: { project: { accountId } } },
          ],
        },
        DOC_LIMIT,
      ),
    ])

    const filesByTypeMap: Partial<Record<FileType, number>> = {}
    for (const row of filesByType) {
      filesByTypeMap[row.fileType as FileType] = row._count._all
    }

    return makeOk({
      account: {
        id: account.id,
        appUrl: agencyOsEntityUrl({ type: 'account', id: account.id }),
        name: account.name,
        email: account.email,
        phone: account.phone,
        status: account.status,
        direction: account.direction,
        country: account.country,
        source: account.source,
        notes: account.notes,
        links: account.links,
        salesChannel: account.salesChannel,
        estimatedValue: account.estimatedValue?.toString() ?? null,
        lastContactedAt: account.lastContactDate?.toISOString() ?? null,
        nextStep: account.nextStep,
        nextStepDueAt: account.nextStepDueAt?.toISOString() ?? null,
        platforms: account.platforms,
        createdAt: account.createdAt.toISOString(),
        updatedAt: account.updatedAt.toISOString(),
      },
      contacts: {
        totalCount: contactsTotal,
        hasMore: contactsTotal > contactsRecent.length,
        items: contactsRecent.map((c: any) => ({
          id: c.id,
          name: c.name,
          role: c.role,
          email: c.email,
          phone: c.phone,
          isPrimary: c.isPrimary,
          createdAt: c.createdAt.toISOString(),
        })),
      },
      projects: {
        totalCount: projectsTotal,
        hasMore: projectsTotal > projectsRecent.length,
        items: projectsRecent.map((p: any) => {
          const lead = p.members[0]?.user
          return {
            id: p.id,
            appUrl: agencyOsEntityUrl({ type: 'project', id: p.id }),
            name: p.name,
            status: p.status,
            createdAt: p.createdAt.toISOString(),
            updatedAt: p.updatedAt.toISOString(),
            leadBuilder: lead
              ? { id: lead.id, name: `${lead.firstName} ${lead.lastName}`.trim() }
              : null,
          }
        }),
      },
      deliverables: {
        totalCount: deliverablesTotal,
        openCount: deliverablesOpen,
        hasMore: deliverablesOpen > deliverablesSample.length,
        items: deliverablesSample.map((d: any) => ({
          id: d.id,
          appUrl: agencyOsEntityUrl({
            type: 'deliverable',
            id: d.id,
            projectId: d.projectId,
          }),
          projectId: d.projectId,
          projectName: d.project.name,
          name: d.name,
          status: d.status,
          ...(canSeeFinance(ctx)
            ? { dueDate: (d.realDeadline ?? d.internalDeadline)?.toISOString() ?? null }
            : {}),
        })),
      },
      meetings: {
        totalCount: meetingsTotal,
        hasMore: meetingsTotal > meetingsRecent.length,
        items: meetingsRecent.map((m: any) => ({
          id: m.id,
          title: m.title,
          startTime: m.startTime.toISOString(),
          endTime: m.endTime.toISOString(),
          platform: m.platform,
          meetingType: m.meetingType,
          keyOutcomes: m.keyOutcomes,
          recordingLink: m.recordingLink,
          transcriptAvailable: !!m.transcript,
          transcriptSize: m.transcript?.length ?? 0,
          transcriptChunks: countChunks(m.transcript?.length ?? 0),
        })),
      },
      conversations: {
        external: {
          totalCount: conversationsExternalTotal,
          hasMore: conversationsExternalTotal > conversationsExternalRecent.length,
          items: conversationsExternalRecent.map((c: any) => ({
            id: c.id,
            appUrl: agencyOsEntityUrl({ type: 'conversation', id: c.id }),
            type: c.type,
            title: c.title,
            platform: c.platform,
            accountHandle: c.accountHandle,
            updatedAt: c.updatedAt.toISOString(),
          })),
        },
        internal: {
          totalCount: conversationsInternalTotal,
          hasMore: conversationsInternalTotal > conversationsInternalRecent.length,
          items: conversationsInternalRecent.map((c: any) => ({
            id: c.id,
            appUrl: agencyOsEntityUrl({ type: 'conversation', id: c.id }),
            type: c.type,
            title: c.title,
            platform: c.platform,
            project: c.project,
            updatedAt: c.updatedAt.toISOString(),
          })),
        },
      },
      opportunities: {
        totalCount: opportunitiesTotal,
        hasMore: opportunitiesTotal > opportunitiesRecent.length,
        items: opportunitiesRecent.map((b: any) => ({
          id: b.id,
          title: b.title,
          status: b.status,
          type: b.type,
          platform: b.platform,
          sourceUrl: b.sourceUrl,
          postedAt: b.postedAt?.toISOString() ?? null,
          budget: b.budget ? b.budget.toString() : null,
          budgetType: b.budgetType,
          duration: b.duration,
          deliveryDays: b.deliveryDays,
        })),
      },
      files: {
        totalCount: filesTotal,
        byType: filesByTypeMap,
      },
      docs: {
        totalCount: docs.totalCount,
        hasMore: docs.totalCount > docs.items.length,
        items: docs.items.map((d: any) => ({
          id: d.id,
          appUrl: agencyOsEntityUrl({ type: 'doc', id: d.id }),
          title: d.title,
          isPinned: d.isPinned,
          contentSize: d.content.length,
          contentChunks: countChunks(d.content.length),
          lastEditedAt: d.updatedAt.toISOString(),
        })),
      },
    })
  },
})
