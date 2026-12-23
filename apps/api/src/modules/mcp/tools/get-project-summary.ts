import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { importedAttachmentFilter } from '../lib/imported-attachment-policy'
import { prisma } from '../../../shared/lib/prisma'
import { projectRoleWhereClause } from '../../projects/projects.service'
import { countChunks } from '../lib/chunking'
import { mapTaskSummaryItem } from '../lib/task-summary'
import { agencyOsEntityUrl } from '../lib/app-url'
import { accessibleDocSample } from '../lib/accessible-doc-sample'
import { canSeeFinance } from '../lib/finance-visibility'
import type { FileType } from '@prisma/client'

const inputSchema = z.object({
  projectId: z.string().uuid(),
})

const DELIVERABLE_LIMIT = 10
const TASK_LIMIT = 10
const MEETING_LIMIT = 5
const DOC_LIMIT = 5
const OPPORTUNITY_LIMIT = 10

type Input = z.infer<typeof inputSchema>

type Output = {
  project: Record<string, unknown>
  deliverables: Record<string, unknown>
  tasks: Record<string, unknown>
  meetings: Record<string, unknown>
  conversation: Record<string, unknown> | null
  files: Record<string, unknown>
  docs: Record<string, unknown>
  opportunities: Record<string, unknown>
}

export const getProjectSummaryTool = defineTool<Input, Output>({
  name: 'get_project_summary',
  description:
    "One-shot snapshot of a project: project record + samples of deliverables, tasks, meetings, project chat, files (count + by-type), docs, and opportunities. Returns counts of everything so you always know how much you didn't see — call the specific list tool for deep dives. This tool never silently truncates: every section has totalCount and hasMore.",
  inputSchema,
  handler: async (input, ctx) => {
    const project = await prisma.project.findFirst({
      where: {
        id: input.projectId,
        deletedAt: null,
        ...projectRoleWhereClause(ctx.userId, ctx.role),
      },
      include: {
        account: { select: { id: true, name: true } },
        members: {
          where: { role: 'LEAD_BUILDER' },
          take: 1,
          include: { user: { select: { id: true, firstName: true, lastName: true } } },
        },
      },
    })
    if (!project) return makeError('not_found', 'Project not found or no access')

    const projectId = project.id
    const accountId = project.accountId
    const attachmentWhere = {
      ...importedAttachmentFilter(ctx),
      OR: [
        { projectId },
        { deliverable: { projectId } },
        { message: { conversation: { projectId } } },
        { task: { OR: [{ projectId }, { deliverable: { projectId } }] } },
        { doc: { OR: [{ projectId }, { deliverable: { projectId } }] } },
      ],
      deletedAt: null,
    }

    const [
      deliverablesTotal,
      deliverablesOpen,
      deliverablesSample,
      tasksTotal,
      tasksOpen,
      tasksSample,
      meetingsTotal,
      meetingsSample,
      projectConversation,
      filesTotal,
      filesByType,
      docs,
      opportunitiesTotal,
      opportunitiesSample,
      salesChannelData,
    ] = await Promise.all([
      prisma.deliverable.count({ where: { projectId, deletedAt: null } }),
      prisma.deliverable.count({
        where: { projectId, deletedAt: null, status: { not: 'COMPLETED' } },
      }),
      prisma.deliverable.findMany({
        where: { projectId, deletedAt: null, status: { not: 'COMPLETED' } },
        orderBy: [{ realDeadline: 'asc' }, { internalDeadline: 'asc' }],
        take: DELIVERABLE_LIMIT,
      }),
      prisma.task.count({ where: { projectId: projectId, deletedAt: null } }),
      prisma.task.count({
        where: {
          projectId: projectId,
          deletedAt: null,
          status: { not: 'DONE' },
        },
      }),
      prisma.task.findMany({
        where: {
          projectId: projectId,
          deletedAt: null,
          status: { not: 'DONE' },
        },
        orderBy: { dueDate: 'asc' },
        take: TASK_LIMIT,
        include: { assignedTo: { select: { id: true, firstName: true, lastName: true } } },
      }),
      prisma.meeting.count({ where: { projectId, deletedAt: null } }),
      prisma.meeting.findMany({
        where: { projectId, deletedAt: null },
        orderBy: { startTime: 'desc' },
        take: MEETING_LIMIT,
      }),
      prisma.conversation.findFirst({
        where: { projectId, type: 'PROJECT_CHAT', deletedAt: null },
        include: {
          _count: { select: { messages: true } },
        },
      }),
      // Files count + by-type across every Attachment link in the
      // project's scope: project itself, deliverables, message attachments
      // in the project chat, task attachments, and doc attachments.
      prisma.attachment.count({ where: attachmentWhere }),
      prisma.attachment.groupBy({
        by: ['fileType'],
        where: attachmentWhere,
        _count: { _all: true },
      }),
      accessibleDocSample(
        ctx,
        { deletedAt: null, OR: [{ projectId }, { deliverable: { projectId } }] },
        DOC_LIMIT,
      ),
      prisma.opportunity.count({
        where: { conversation: { projectId } },
      }),
      prisma.opportunity.findMany({
        where: { conversation: { projectId } },
        orderBy: { postedAt: 'desc' },
        take: OPPORTUNITY_LIMIT,
      }),
      prisma.account.findFirst({
        where: { id: accountId },
        select: { salesChannelId: true },
      }),
    ])

    // Determine sales channel
    let salesChannel = null
    if (salesChannelData?.salesChannelId) {
      const sc = await prisma.salesChannel.findFirst({
        where: { id: salesChannelData.salesChannelId },
        select: { id: true, name: true },
      })
      salesChannel = sc
    }

    // Get last message for project conversation
    let lastMessageAt = null
    let messageCount = 0
    if (projectConversation) {
      messageCount = projectConversation._count.messages
      const lastMsg = await prisma.message.findFirst({
        where: { conversationId: projectConversation.id, deletedAt: null },
        orderBy: { sentAt: 'desc' },
        select: { sentAt: true },
      })
      lastMessageAt = lastMsg?.sentAt
    }

    const filesByTypeMap: Partial<Record<FileType, number>> = {}
    for (const row of filesByType) {
      filesByTypeMap[row.fileType as FileType] = row._count._all
    }

    const leadBuilder = project.members[0]?.user
    const leadBuilderObj = leadBuilder
      ? { id: leadBuilder.id, name: `${leadBuilder.firstName} ${leadBuilder.lastName}`.trim() }
      : null

    return makeOk({
      project: {
        id: project.id,
        appUrl: agencyOsEntityUrl({ type: 'project', id: project.id }),
        name: project.name,
        status: project.status,
        createdAt: project.createdAt.toISOString(),
        updatedAt: project.updatedAt.toISOString(),
        account: project.account,
        salesChannel,
        leadBuilder: leadBuilderObj,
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
          projectName: project.name,
          name: d.name,
          status: d.status,
          ...(canSeeFinance(ctx)
            ? { dueDate: (d.realDeadline ?? d.internalDeadline)?.toISOString() ?? null }
            : {}),
          completedAt: d.completedAt?.toISOString() ?? null,
        })),
      },
      tasks: {
        totalCount: tasksTotal,
        openCount: tasksOpen,
        hasMore: tasksOpen > tasksSample.length,
        items: tasksSample.map(mapTaskSummaryItem),
      },
      meetings: {
        totalCount: meetingsTotal,
        hasMore: meetingsTotal > meetingsSample.length,
        items: meetingsSample.map((m: any) => ({
          id: m.id,
          title: m.title,
          startTime: m.startTime.toISOString(),
          endTime: m.endTime.toISOString(),
          platform: m.platform,
          meetingType: m.meetingType,
          transcriptAvailable: !!m.transcript,
          transcriptSize: m.transcript?.length ?? 0,
          transcriptChunks: countChunks(m.transcript?.length ?? 0),
          recordingLink: m.recordingLink,
          keyOutcomes: m.keyOutcomes,
        })),
      },
      conversation: projectConversation
        ? {
            id: projectConversation.id,
            appUrl: agencyOsEntityUrl({
              type: 'conversation',
              id: projectConversation.id,
            }),
            type: projectConversation.type,
            lastMessageAt: lastMessageAt?.toISOString() ?? null,
            messageCount,
          }
        : null,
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
          contentSize: d.content?.length ?? 0,
          contentChunks: countChunks(d.content?.length ?? 0),
          isPinned: d.isPinned,
          lastEditedAt: d.updatedAt.toISOString(),
        })),
      },
      opportunities: {
        totalCount: opportunitiesTotal,
        hasMore: opportunitiesTotal > opportunitiesSample.length,
        items: opportunitiesSample.map((o: any) => ({
          id: o.id,
          title: o.title,
          status: o.status,
          type: o.type,
          platform: o.platform,
          sourceUrl: o.sourceUrl,
          postedAt: o.postedAt?.toISOString() ?? null,
          budget: o.budget?.toString() ?? null,
          budgetType: o.budgetType,
          duration: o.duration,
          deliveryDays: o.deliveryDays,
        })),
      },
    })
  },
})
