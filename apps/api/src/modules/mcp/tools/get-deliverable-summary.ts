import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { prisma } from '../../../shared/lib/prisma'
import { projectRoleWhereClause } from '../../projects/projects.service'
import { countChunks } from '../lib/chunking'
import { mapTaskSummaryItem } from '../lib/task-summary'
import { agencyOsEntityUrl } from '../lib/app-url'
import { accessibleDocSample } from '../lib/accessible-doc-sample'
import type { FileType } from '@prisma/client'
import { importedAttachmentFilter } from '../lib/imported-attachment-policy'

const inputSchema = z.object({
  deliverableId: z.string().uuid(),
})

const TASK_LIMIT = 20
const FILE_LIMIT = 10
const DOC_LIMIT = 5
const MEETING_LIMIT = 5

type Input = z.infer<typeof inputSchema>

type Output = {
  deliverable: Record<string, unknown>
  project: Record<string, unknown>
  account: Record<string, unknown>
  tasks: Record<string, unknown>
  files: Record<string, unknown>
  docs: Record<string, unknown>
  meetings: Record<string, unknown>
}

export const getDeliverableSummaryTool = defineTool<Input, Output>({
  name: 'get_deliverable_summary',
  description:
    "One-shot snapshot of a deliverable: full deliverable record, parent project and account, plus samples of tasks, files, docs, and meetings. Meetings shown are at the project level — the schema does not yet support per-deliverable meeting tagging. Returns counts of everything so you always know how much you didn't see — call the specific list tool for deep dives. This tool never silently truncates: every section has totalCount and hasMore.",
  inputSchema,
  handler: async (input, ctx) => {
    const deliverable = await prisma.deliverable.findFirst({
      where: {
        id: input.deliverableId,
        deletedAt: null,
        project: {
          deletedAt: null,
          ...projectRoleWhereClause(ctx.userId, ctx.role),
        },
      },
      include: {
        project: {
          include: { account: { select: { id: true, name: true } } },
        },
      },
    })

    if (!deliverable) {
      return makeError('not_found', 'Deliverable not found or no access')
    }

    const deliverableId = deliverable.id
    const projectId = deliverable.projectId
    const attachmentWhere = {
      ...importedAttachmentFilter(ctx),
      OR: [
        { deliverableId },
        { task: { deliverableId } },
        { doc: { deliverableId } },
        { message: { conversation: { projectId } } },
      ],
      deletedAt: null,
    }
    const docsWhere = { deletedAt: null, OR: [{ deliverableId }] }

    const [
      tasksTotal,
      tasksOpen,
      tasksSample,
      filesTotal,
      filesByType,
      filesSample,
      docs,
      meetingsTotal,
      meetingsSample,
    ] = await Promise.all([
      prisma.task.count({ where: { deliverableId, deletedAt: null } }),
      prisma.task.count({
        where: { deliverableId, deletedAt: null, status: { not: 'DONE' } },
      }),
      prisma.task.findMany({
        where: { deliverableId, deletedAt: null, status: { not: 'DONE' } },
        orderBy: { dueDate: 'asc' },
        take: TASK_LIMIT,
        include: { assignedTo: { select: { id: true, firstName: true, lastName: true } } },
      }),
      prisma.attachment.count({ where: attachmentWhere }),
      prisma.attachment.groupBy({
        by: ['fileType'],
        where: attachmentWhere,
        _count: { _all: true },
      }),
      prisma.attachment.findMany({
        where: attachmentWhere,
        orderBy: { createdAt: 'desc' },
        take: FILE_LIMIT,
        include: { uploadedBy: { select: { id: true, firstName: true, lastName: true } } },
      }),
      accessibleDocSample(ctx, docsWhere, DOC_LIMIT),
      prisma.meeting.count({ where: { projectId, deletedAt: null } }),
      prisma.meeting.findMany({
        where: { projectId, deletedAt: null },
        orderBy: { startTime: 'desc' },
        take: MEETING_LIMIT,
      }),
    ])

    const filesByTypeMap: Partial<Record<FileType, number>> = {}
    for (const row of filesByType) {
      filesByTypeMap[row.fileType as FileType] = row._count._all
    }

    return makeOk({
      deliverable: {
        id: deliverable.id,
        appUrl: agencyOsEntityUrl({
          type: 'deliverable',
          id: deliverable.id,
          projectId: deliverable.project.id,
        }),
        name: deliverable.name,
        description: deliverable.description,
        status: deliverable.status,
        orderType: deliverable.orderType,
        budgetHours: deliverable.budgetHours?.toString() ?? null,
        realDeadline: deliverable.realDeadline?.toISOString() ?? null,
        internalDeadline: deliverable.internalDeadline?.toISOString() ?? null,
        completedAt: deliverable.completedAt?.toISOString() ?? null,
        createdAt: deliverable.createdAt.toISOString(),
        updatedAt: deliverable.updatedAt.toISOString(),
      },
      project: {
        id: deliverable.project.id,
        appUrl: agencyOsEntityUrl({ type: 'project', id: deliverable.project.id }),
        name: deliverable.project.name,
        status: deliverable.project.status,
      },
      account: {
        id: deliverable.project.account.id,
        appUrl: agencyOsEntityUrl({
          type: 'account',
          id: deliverable.project.account.id,
        }),
        name: deliverable.project.account.name,
      },
      tasks: {
        totalCount: tasksTotal,
        openCount: tasksOpen,
        hasMore: tasksOpen > tasksSample.length,
        items: tasksSample.map(mapTaskSummaryItem),
      },
      files: {
        totalCount: filesTotal,
        byType: filesByTypeMap,
        hasMore: filesTotal > filesSample.length,
        items: filesSample.map((f: any) => ({
          id: f.id,
          appUrl: agencyOsEntityUrl({ type: 'file', id: f.id }),
          fileName: f.fileName,
          fileType: f.fileType,
          sizeBytes: f.fileSize,
          uploadedAt: f.createdAt.toISOString(),
          uploadedBy: {
            id: f.uploadedBy.id,
            name: `${f.uploadedBy.firstName} ${f.uploadedBy.lastName}`.trim(),
          },
        })),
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
    })
  },
})
