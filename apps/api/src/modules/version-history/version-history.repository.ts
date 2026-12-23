import type {
  VersionHistoryPage,
  VersionHistoryRevisionDetail,
  VersionHistoryRevisionSummary,
  VersionHistorySelection,
  VersionHistorySubject,
  VersionHistoryTrigger,
} from '@agencyos/types'
import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { decodeVersionHistoryCursor, encodeVersionHistoryCursor } from './version-history-cursor'
import type { VersionSnapshot } from './version-history-content'

const userSelect = {
  id: true,
  firstName: true,
  lastName: true,
  avatarUrl: true,
} satisfies Prisma.UserSelect

const revisionInclude = {
  primaryEditor: { select: userSelect },
  contributors: {
    orderBy: { userId: 'asc' as const },
    select: { user: { select: userSelect } },
  },
} satisfies Prisma.RichTextRevisionInclude

type RevisionRow = Prisma.RichTextRevisionGetPayload<{ include: typeof revisionInclude }>

export interface CreateRevisionInput {
  subject: VersionHistorySubject
  snapshot: VersionSnapshot
  contentHash: string
  primaryEditorId: string | null
  contributorIds: string[]
  trigger: VersionHistoryTrigger
  restoredFromId?: string | null
}

export interface ListRevisionsInput {
  cursor?: string
  limit: number
}

function subjectWhere(subject: VersionHistorySubject): Prisma.RichTextRevisionWhereInput {
  return subject.kind === 'DOCUMENT' ? { docId: subject.id } : { taskId: subject.id }
}

function subjectIds(subject: VersionHistorySubject) {
  return subject.kind === 'DOCUMENT'
    ? { docId: subject.id, taskId: null }
    : { docId: null, taskId: subject.id }
}

function serializeSummary(row: RevisionRow): VersionHistoryRevisionSummary {
  return {
    id: row.id,
    title: row.title,
    trigger: row.trigger,
    restoredFromId: row.restoredFromId,
    createdAt: row.createdAt.toISOString(),
    primaryEditor: row.primaryEditor,
    contributors: row.contributors.map(({ user }) => user),
  }
}

function serializeDetail(row: RevisionRow): VersionHistoryRevisionDetail {
  return { ...serializeSummary(row), content: row.content }
}

export async function createRevisionIfChanged(input: CreateRevisionInput): Promise<{
  created: boolean
  revision: VersionHistoryRevisionDetail | null
}> {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const latest = await tx.richTextRevision.findFirst({
      where: subjectWhere(input.subject),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { contentHash: true },
    })

    if (latest?.contentHash === input.contentHash) {
      return { created: false, revision: null }
    }

    const contributorIds = [...new Set(input.contributorIds)]
    const revision = await tx.richTextRevision.create({
      data: {
        ...subjectIds(input.subject),
        title: input.snapshot.title,
        content: input.snapshot.content,
        contentHash: input.contentHash,
        trigger: input.trigger,
        primaryEditorId: input.primaryEditorId,
        restoredFromId: input.restoredFromId ?? null,
        contributors: { create: contributorIds.map((userId) => ({ userId })) },
      },
      include: revisionInclude,
    })

    return { created: true, revision: serializeDetail(revision) }
  })
}

export async function listRevisions(
  subject: VersionHistorySubject,
  input: ListRevisionsInput,
): Promise<VersionHistoryPage> {
  const cursor = input.cursor ? decodeVersionHistoryCursor(input.cursor) : null
  const where: Prisma.RichTextRevisionWhereInput = {
    ...subjectWhere(subject),
    ...(cursor
      ? {
          OR: [
            { createdAt: { lt: cursor.createdAt } },
            { createdAt: cursor.createdAt, id: { lt: cursor.id } },
          ],
        }
      : {}),
  }
  const rows = await prisma.richTextRevision.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: input.limit + 1,
    include: revisionInclude,
  })
  const hasMore = rows.length > input.limit
  const pageRows = hasMore ? rows.slice(0, input.limit) : rows
  const boundary = pageRows.at(-1)

  return {
    data: pageRows.map(serializeSummary),
    nextCursor:
      hasMore && boundary
        ? encodeVersionHistoryCursor({ createdAt: boundary.createdAt, id: boundary.id })
        : null,
  }
}

export async function getLatestRevision(
  subject: VersionHistorySubject,
): Promise<VersionHistoryRevisionDetail | null> {
  const row = await prisma.richTextRevision.findFirst({
    where: subjectWhere(subject),
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    include: revisionInclude,
  })
  return row ? serializeDetail(row) : null
}

export async function getRevisionSelection(
  subject: VersionHistorySubject,
  revisionId: string,
): Promise<VersionHistorySelection | null> {
  const revision = await prisma.richTextRevision.findFirst({
    where: { ...subjectWhere(subject), id: revisionId },
    include: revisionInclude,
  })
  if (!revision) return null

  const comparison = await prisma.richTextRevision.findFirst({
    where: {
      ...subjectWhere(subject),
      OR: [
        { createdAt: { lt: revision.createdAt } },
        { createdAt: revision.createdAt, id: { lt: revision.id } },
      ],
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    include: revisionInclude,
  })

  return {
    revision: serializeDetail(revision),
    comparison: comparison ? serializeDetail(comparison) : null,
  }
}
