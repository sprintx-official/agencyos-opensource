import type { ModuleKey } from '@agencyos/types'
import { prisma } from '../lib/prisma'
import { accessStateOf, mayUse } from './access-state'

interface AttachmentLinks {
  messageId: string | null
  assistantThreadId: string | null
  taskId: string | null
  docId: string | null
  opportunityId: string | null
  deliverableId: string | null
  projectId: string | null
  accountId: string | null
}

/** The modules an attachment belongs to, taken from the most specific record holding it. */
function attachmentModules(file: AttachmentLinks): ModuleKey[] {
  if (file.messageId || file.assistantThreadId) return ['conversations', 'importChat']
  if (file.taskId) return ['tasks']
  if (file.docId) return ['docs']
  if (file.opportunityId) return ['opportunities']
  if (file.deliverableId || file.projectId) return ['projects']
  if (file.accountId) return ['accounts']
  return []
}

export async function mayOpenAttachment(userId: string, fileId: string): Promise<boolean> {
  if (!accessStateOf(userId)?.accessRole || mayUse(userId, ['files'])) return true
  const file = await prisma.attachment.findUnique({
    where: { id: fileId },
    select: {
      messageId: true,
      assistantThreadId: true,
      taskId: true,
      docId: true,
      opportunityId: true,
      deliverableId: true,
      projectId: true,
      accountId: true,
    },
  })
  const modules = file ? attachmentModules(file) : []
  return modules.length === 0 || mayUse(userId, modules)
}
