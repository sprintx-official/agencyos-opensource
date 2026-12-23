import { prisma } from '../../shared/lib/prisma'
import { signAllAvatars } from '../../shared/lib/avatar'
import { canAccessDoc } from '../docs/docs.access.service'
import { blockerAccessFilter } from '../blockers/blockers.access'
import { accessibleTaskWhere } from '../tasks/tasks.service'

export interface MessageReferenceInput {
  type: 'file' | 'doc' | 'blocker' | 'task'
  id: string
}

type ValidateResult = { ok: true } | { ok: false; deniedId: string; reason: string }

export async function validateSenderCanReference(
  userId: string,
  userRole: string,
  refs: MessageReferenceInput[],
): Promise<ValidateResult> {
  for (const ref of refs) {
    if (ref.type === 'doc') {
      const { allowed } = await canAccessDoc(userId, ref.id, userRole)
      if (!allowed) return { ok: false, deniedId: ref.id, reason: 'No access to doc' }
    } else if (ref.type === 'blocker') {
      const ok = await canSenderAccessBlocker(userId, userRole, ref.id)
      if (!ok) return { ok: false, deniedId: ref.id, reason: 'No access to blocker' }
    } else if (ref.type === 'task') {
      const ok = await canSenderAccessTask(userId, userRole, ref.id)
      if (!ok) return { ok: false, deniedId: ref.id, reason: 'No access to task' }
    } else {
      const ok = await canSenderAccessFile(userId, userRole, ref.id)
      if (!ok) return { ok: false, deniedId: ref.id, reason: 'No access to file' }
    }
  }
  return { ok: true }
}

async function canSenderAccessFile(
  userId: string,
  userRole: string,
  fileId: string,
): Promise<boolean> {
  if (userRole === 'OWNER') return true
  const file = await prisma.attachment.findUnique({
    where: { id: fileId },
    select: { uploadedById: true, projectId: true },
  })
  if (!file) return false
  if (file.uploadedById === userId) return true
  if (file.projectId) {
    const member = await prisma.projectMember.findFirst({
      where: { projectId: file.projectId, userId },
      select: { id: true },
    })
    if (member) return true
  }
  const share = await prisma.fileShare.findFirst({
    where: { fileId, userId },
    select: { id: true },
  })
  return Boolean(share)
}

async function canSenderAccessBlocker(
  userId: string,
  userRole: string,
  blockerId: string,
): Promise<boolean> {
  const blocker = await prisma.blocker.findFirst({
    where: { id: blockerId, deletedAt: null, ...blockerAccessFilter(userId, userRole) },
    select: { id: true },
  })
  return Boolean(blocker)
}

async function canSenderAccessTask(
  userId: string,
  userRole: string,
  taskId: string,
): Promise<boolean> {
  const task = await prisma.task.findFirst({
    where: { id: taskId, deletedAt: null, ...accessibleTaskWhere({ userId, role: userRole }) },
    select: { id: true },
  })
  return Boolean(task)
}

export type HydratedReference =
  | {
      type: 'doc'
      id: string
      allowed: true
      title: string
      lastEditedAt: string
      lastEditedBy: { id: string; firstName: string; lastName: string } | null
    }
  | {
      type: 'file'
      id: string
      allowed: true
      fileName: string
      fileSize: number
      mimeType: string
      storageUrl: string | null
    }
  | {
      type: 'blocker'
      id: string
      allowed: true
      title: string
      blockerFrom: string | null
      description: string | null
      status: 'PENDING' | 'IN_PROGRESS' | 'RESOLVED'
      dueDate: string | null
      assignedTo: {
        id: string
        firstName: string
        lastName: string
        avatarUrl: string | null
      } | null
      projectId: string | null
    }
  | {
      type: 'task'
      id: string
      allowed: true
      title: string
      description: string | null
      status: 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE'
      dueDate: string | null
      assignedTo: {
        id: string
        firstName: string
        lastName: string
        avatarUrl: string | null
      } | null
      projectId: string | null
    }
  | { type: 'file' | 'doc'; id: string; allowed: false }
  | { type: 'blocker'; id: string; allowed: false; exists: boolean }
  | { type: 'task'; id: string; allowed: false; exists: boolean }

export async function hydrateReferences(
  viewerId: string,
  viewerRole: string,
  refs: MessageReferenceInput[],
): Promise<HydratedReference[]> {
  if (refs.length === 0) return []

  const docIds = [...new Set(refs.filter((r) => r.type === 'doc').map((r) => r.id))]
  const fileIds = [...new Set(refs.filter((r) => r.type === 'file').map((r) => r.id))]
  const blockerIds = refs.filter((r) => r.type === 'blocker').map((r) => r.id)
  const taskIds = refs.filter((r) => r.type === 'task').map((r) => r.id)

  const [docRows, fileRows, blockerRows, taskRows] = await Promise.all([
    docIds.length
      ? prisma.doc.findMany({
          where: { id: { in: docIds }, deletedAt: null },
          select: {
            id: true,
            title: true,
            updatedAt: true,
            lastEditedBy: { select: { id: true, firstName: true, lastName: true } },
          },
        })
      : Promise.resolve([]),
    fileIds.length
      ? prisma.attachment.findMany({
          where: { id: { in: fileIds }, deletedAt: null },
          select: {
            id: true,
            fileName: true,
            fileSize: true,
            mimeType: true,
            storageUrl: true,
          },
        })
      : Promise.resolve([]),
    blockerIds.length
      ? prisma.blocker.findMany({
          where: {
            id: { in: blockerIds },
            deletedAt: null,
            ...blockerAccessFilter(viewerId, viewerRole),
          },
          select: {
            id: true,
            title: true,
            blockerFrom: true,
            description: true,
            status: true,
            dueDate: true,
            projectId: true,
            assignedTo: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
          },
        })
      : Promise.resolve([]),
    taskIds.length
      ? prisma.task.findMany({
          where: {
            id: { in: taskIds },
            deletedAt: null,
            ...accessibleTaskWhere({ userId: viewerId, role: viewerRole }),
          },
          select: {
            id: true,
            title: true,
            description: true,
            status: true,
            dueDate: true,
            projectId: true,
            assignedTo: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
          },
        })
      : Promise.resolve([]),
  ])

  // Parallel: canAccessDoc is a recursive CTE plus follow-ups, serial would be K·N round-trips.
  const [docAccessEntries, fileAccessEntries] = await Promise.all([
    Promise.all(
      docIds.map(async (id) => {
        const { allowed } = await canAccessDoc(viewerId, id, viewerRole)
        return [id, allowed] as const
      }),
    ),
    Promise.all(
      fileIds.map(async (id) => {
        const allowed = await canSenderAccessFile(viewerId, viewerRole, id)
        return [id, allowed] as const
      }),
    ),
  ])
  const docAccess = new Map<string, boolean>(docAccessEntries)
  const fileAccess = new Map<string, boolean>(fileAccessEntries)

  type DocRow = (typeof docRows)[number]
  type FileRow = (typeof fileRows)[number]
  type BlockerRow = (typeof blockerRows)[number]
  type TaskRow = (typeof taskRows)[number]
  const docById = new Map<string, DocRow>(docRows.map((d: DocRow) => [d.id, d] as const))
  const fileById = new Map<string, FileRow>(fileRows.map((f: FileRow) => [f.id, f] as const))
  // blockerRows is already access-filtered: presence in the map means allowed.
  const blockerById = new Map<string, BlockerRow>(
    blockerRows.map((b: BlockerRow) => [b.id, b] as const),
  )
  const taskById = new Map<string, TaskRow>(taskRows.map((t: TaskRow) => [t.id, t] as const))

  // Distinguish deleted blockers from ones the viewer can't see.
  const missingBlockerIds = blockerIds.filter((id) => !blockerById.has(id))
  const liveButHiddenBlockerIds = missingBlockerIds.length
    ? new Set(
        (
          await prisma.blocker.findMany({
            where: { id: { in: missingBlockerIds }, deletedAt: null },
            select: { id: true },
          })
        ).map((b: { id: string }) => b.id),
      )
    : new Set<string>()

  const missingTaskIds = taskIds.filter((id) => !taskById.has(id))
  const liveButHiddenTaskIds = missingTaskIds.length
    ? new Set(
        (
          await prisma.task.findMany({
            where: { id: { in: missingTaskIds }, deletedAt: null },
            select: { id: true },
          })
        ).map((t: { id: string }) => t.id),
      )
    : new Set<string>()

  const hydrated = refs.map<HydratedReference>((ref) => {
    if (ref.type === 'doc') {
      const allowed = docAccess.get(ref.id) === true
      const row = docById.get(ref.id)
      if (!allowed || !row) return { type: 'doc', id: ref.id, allowed: false }
      return {
        type: 'doc',
        id: ref.id,
        allowed: true,
        title: row.title,
        lastEditedAt: row.updatedAt.toISOString(),
        lastEditedBy: row.lastEditedBy,
      }
    }
    if (ref.type === 'blocker') {
      const row = blockerById.get(ref.id)
      if (!row) {
        return {
          type: 'blocker',
          id: ref.id,
          allowed: false,
          exists: liveButHiddenBlockerIds.has(ref.id),
        }
      }
      return {
        type: 'blocker',
        id: ref.id,
        allowed: true,
        title: row.title,
        blockerFrom: row.blockerFrom,
        description: row.description,
        status: row.status,
        dueDate: row.dueDate ? row.dueDate.toISOString() : null,
        assignedTo: row.assignedTo,
        projectId: row.projectId,
      }
    }
    if (ref.type === 'task') {
      const row = taskById.get(ref.id)
      if (!row) {
        return {
          type: 'task',
          id: ref.id,
          allowed: false,
          exists: liveButHiddenTaskIds.has(ref.id),
        }
      }
      return {
        type: 'task',
        id: ref.id,
        allowed: true,
        title: row.title,
        description: row.description,
        status: row.status,
        dueDate: row.dueDate ? row.dueDate.toISOString() : null,
        assignedTo: row.assignedTo,
        projectId: row.projectId,
      }
    }
    const allowed = fileAccess.get(ref.id) === true
    const row = fileById.get(ref.id)
    if (!allowed || !row) return { type: 'file', id: ref.id, allowed: false }
    return {
      type: 'file',
      id: ref.id,
      allowed: true,
      fileName: row.fileName,
      fileSize: row.fileSize,
      mimeType: row.mimeType,
      storageUrl: row.storageUrl,
    }
  })

  return signAllAvatars(hydrated)
}

// Hydrates metadata `references` per viewer (access-checked) onto `message.references`.
export async function attachReferences<T extends { id: string; metadata: unknown }>(
  viewerId: string,
  viewerRole: string,
  messages: T[],
): Promise<(T & { references: HydratedReference[] })[]> {
  type RefsMeta = { references?: MessageReferenceInput[] }
  const allRefs: { messageId: string; ref: MessageReferenceInput }[] = []
  for (const m of messages) {
    const meta = (m.metadata as RefsMeta | null) ?? null
    if (meta && Array.isArray(meta.references)) {
      for (const r of meta.references) allRefs.push({ messageId: m.id, ref: r })
    }
  }
  if (allRefs.length === 0) return messages.map((m) => ({ ...m, references: [] }))

  const hydrated = await hydrateReferences(
    viewerId,
    viewerRole,
    allRefs.map((x) => x.ref),
  )
  const byMessageId = new Map<string, HydratedReference[]>()
  allRefs.forEach((x, i) => {
    const list = byMessageId.get(x.messageId) ?? []
    list.push(hydrated[i])
    byMessageId.set(x.messageId, list)
  })
  return messages.map((m) => ({ ...m, references: byMessageId.get(m.id) ?? [] }))
}
