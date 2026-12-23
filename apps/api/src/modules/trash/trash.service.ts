import type { Prisma } from '@prisma/client'
import { prismaHard } from '../../shared/lib/prisma'
import type { TrashEntityType } from './trash.schema'
import {
  getChildren as getChildrenRaw,
  restoreEntity as restoreEntityRaw,
} from './trash-list.service'
import {
  orEntityNotFound,
  guardActiveMeetingSchedule,
  cascadeDeleteVaultEnvironments,
  cascadeDeleteDocChildren,
  cascadeDeleteMessageArtifacts,
  detachOrphanedMessageReferences,
} from './trash.helpers'

export { listTrash } from './trash-list.service'

export function getChildren(entityType: TrashEntityType, id: string) {
  return orEntityNotFound(getChildrenRaw(entityType, id))
}

export function restoreEntity(entityType: TrashEntityType, id: string) {
  return orEntityNotFound(restoreEntityRaw(entityType, id))
}

export function permanentDeleteEntity(entityType: TrashEntityType, id: string) {
  return orEntityNotFound(deleteByType(entityType, id))
}

async function deleteByType(entityType: TrashEntityType, id: string) {
  if (entityType === 'account') return deleteAccount(id)
  if (entityType === 'project') return deleteProject(id)
  if (entityType === 'deliverable') return deleteDeliverable(id)
  if (entityType === 'task') return deleteTask(id)
  if (entityType === 'doc') return deleteDoc(id)
  if (entityType === 'meeting') return deleteMeeting(id)
  if (entityType === 'conversation') return deleteConversation(id)
  const _exhaustive: never = entityType
  throw new Error(`Unhandled entity type: ${String(_exhaustive)}`)
}

async function deleteConversation(id: string) {
  await guardActiveMeetingSchedule(prismaHard, id)

  await prismaHard.$transaction(async (tx: Prisma.TransactionClient) => {
    const msgIds = (
      await tx.message.findMany({ where: { conversationId: id }, select: { id: true } })
    ).map((m: any) => m.id)

    await cascadeDeleteMessageArtifacts(tx, msgIds)
    await detachOrphanedMessageReferences(tx, msgIds)
    await tx.notification.deleteMany({ where: { conversationId: id } })
    await tx.opportunity.updateMany({
      where: { conversationId: id },
      data: { conversationId: null },
    })
    await tx.message.deleteMany({ where: { conversationId: id } })
    await tx.conversation.delete({ where: { id } })
  })
}

async function deleteAccount(id: string) {
  await prismaHard.$transaction(async (tx: Prisma.TransactionClient) => {
    const projectIds = (
      await tx.project.findMany({ where: { accountId: id }, select: { id: true } })
    ).map((p: any) => p.id)
    const convIds = (
      await tx.conversation.findMany({ where: { accountId: id }, select: { id: true } })
    ).map((c: any) => c.id)
    const msgIds = (
      await tx.message.findMany({ where: { accountId: id }, select: { id: true } })
    ).map((m: any) => m.id)
    const contactIds = (
      await tx.accountContact.findMany({ where: { accountId: id }, select: { id: true } })
    ).map((c: any) => c.id)
    const delivIds = projectIds.length
      ? (
          await tx.deliverable.findMany({
            where: { projectId: { in: projectIds } },
            select: { id: true },
          })
        ).map((d: any) => d.id)
      : []

    await cascadeDeleteMessageArtifacts(tx, msgIds)
    await tx.meetingAttendee.deleteMany({ where: { meeting: { accountId: id } } })
    await tx.meetingActionItem.deleteMany({ where: { meeting: { accountId: id } } })
    if (contactIds.length) {
      await tx.platformHandle.deleteMany({ where: { accountContactId: { in: contactIds } } })
    }
    if (convIds.length) {
      await tx.notification.deleteMany({ where: { conversationId: { in: convIds } } })
    }
    if (projectIds.length) {
      await tx.notification.deleteMany({ where: { projectId: { in: projectIds } } })
    }
    if (delivIds.length) {
      await tx.deliveryLog.deleteMany({ where: { deliverableId: { in: delivIds } } })
      await tx.timeEntry.deleteMany({ where: { deliverableId: { in: delivIds } } })
      await tx.task.deleteMany({ where: { deliverableId: { in: delivIds } } })
      await tx.attachment.deleteMany({ where: { deliverableId: { in: delivIds } } })
      await tx.importBatch.deleteMany({ where: { deliverableId: { in: delivIds } } })
      await cascadeDeleteDocChildren(tx, { deliverableId: { in: delivIds } })
      await tx.doc.deleteMany({ where: { deliverableId: { in: delivIds } } })
      await tx.message.deleteMany({ where: { deliverableId: { in: delivIds } } })
    }
    if (projectIds.length) {
      await cascadeDeleteDocChildren(tx, { projectId: { in: projectIds } })
    }
    await cascadeDeleteDocChildren(tx, { accountId: id })
    await tx.activityLog.deleteMany({ where: { entityType: 'CLIENT', entityId: id } })
    if (projectIds.length) {
      await tx.activityLog.deleteMany({
        where: { entityType: 'PROJECT', entityId: { in: projectIds } },
      })
    }
    if (projectIds.length) {
      await tx.deliverable.deleteMany({ where: { projectId: { in: projectIds } } })
      await tx.projectMember.deleteMany({ where: { projectId: { in: projectIds } } })
      await tx.timeEntry.deleteMany({ where: { projectId: { in: projectIds } } })
      await tx.doc.deleteMany({ where: { projectId: { in: projectIds } } })
    }
    await cascadeDeleteVaultEnvironments(tx, { accountId: id })
    await tx.projectCredential.deleteMany({ where: { accountId: id } })
    await tx.importBatch.deleteMany({ where: { accountId: id } })
    await tx.meeting.deleteMany({ where: { accountId: id } })
    await tx.task.deleteMany({ where: { accountId: id } })
    await tx.message.deleteMany({ where: { accountId: id } })
    await tx.conversation.deleteMany({ where: { accountId: id } })
    await tx.accountAssignment.deleteMany({ where: { accountId: id } })
    await tx.accountTag.deleteMany({ where: { accountId: id } })
    await tx.accountContact.deleteMany({ where: { accountId: id } })
    await tx.opportunity.deleteMany({ where: { accountId: id } })
    await tx.salesChannel.deleteMany({ where: { accountId: id } })
    await tx.doc.deleteMany({ where: { accountId: id } })
    await tx.project.deleteMany({ where: { accountId: id } })
    await tx.account.delete({ where: { id } })
  })
}

async function deleteProject(id: string) {
  await prismaHard.$transaction(async (tx: Prisma.TransactionClient) => {
    const convIds = (
      await tx.conversation.findMany({ where: { projectId: id }, select: { id: true } })
    ).map((c: any) => c.id)
    await guardActiveMeetingSchedule(tx, convIds)

    const delivIds = (
      await tx.deliverable.findMany({ where: { projectId: id }, select: { id: true } })
    ).map((d: any) => d.id)

    if (delivIds.length) {
      await tx.deliveryLog.deleteMany({ where: { deliverableId: { in: delivIds } } })
      await tx.timeEntry.deleteMany({ where: { deliverableId: { in: delivIds } } })
      await tx.task.deleteMany({ where: { deliverableId: { in: delivIds } } })
      await tx.attachment.deleteMany({ where: { deliverableId: { in: delivIds } } })
      await tx.importBatch.deleteMany({ where: { deliverableId: { in: delivIds } } })
      await tx.doc.deleteMany({ where: { deliverableId: { in: delivIds } } })
      await tx.message.deleteMany({ where: { deliverableId: { in: delivIds } } })
    }
    await cascadeDeleteVaultEnvironments(tx, { projectId: id })
    await tx.deliverable.deleteMany({ where: { projectId: id } })
    await tx.projectMember.deleteMany({ where: { projectId: id } })
    await tx.projectCredential.deleteMany({ where: { projectId: id } })
    await tx.notification.deleteMany({ where: { projectId: id } })
    await tx.importBatch.deleteMany({ where: { projectId: id } })
    await tx.timeEntry.deleteMany({ where: { projectId: id } })
    await cascadeDeleteDocChildren(tx, { projectId: id })
    await tx.doc.deleteMany({ where: { projectId: id } })
    await tx.message.deleteMany({ where: { projectId: id } })
    await tx.conversation.deleteMany({ where: { projectId: id } })
    await tx.activityLog.deleteMany({ where: { entityType: 'PROJECT', entityId: id } })
    await tx.project.delete({ where: { id } })
  })
}

async function deleteDeliverable(id: string) {
  await prismaHard.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.deliveryLog.deleteMany({ where: { deliverableId: id } })
    await tx.timeEntry.deleteMany({ where: { deliverableId: id } })
    await tx.task.deleteMany({ where: { deliverableId: id } })
    await tx.attachment.deleteMany({ where: { deliverableId: id } })
    await tx.importBatch.deleteMany({ where: { deliverableId: id } })
    await tx.doc.deleteMany({ where: { deliverableId: id } })
    await tx.message.deleteMany({ where: { deliverableId: id } })
    await tx.activityLog.deleteMany({ where: { entityType: 'DELIVERABLE', entityId: id } })
    await tx.deliverable.delete({ where: { id } })
  })
}

async function deleteTask(id: string) {
  await prismaHard.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.taskChecklistItem.deleteMany({ where: { taskId: id } })
    await tx.taskTag.deleteMany({ where: { taskId: id } })
    await tx.meetingActionItem.deleteMany({ where: { taskId: id } })
    await tx.timeEntry.deleteMany({ where: { taskId: id } })
    await tx.attachment.deleteMany({ where: { taskId: id } })
    await tx.activityLog.deleteMany({ where: { entityType: 'TASK', entityId: id } })
    await tx.task.delete({ where: { id } })
  })
}

async function deleteDoc(id: string) {
  await prismaHard.$transaction(async (tx: Prisma.TransactionClient) => {
    await cascadeDeleteDocChildren(tx, { id })
    await tx.doc.deleteMany({ where: { parentId: id } })
    await tx.activityLog.deleteMany({ where: { entityType: 'DOC', entityId: id } })
    await tx.doc.delete({ where: { id } })
  })
}

async function deleteMeeting(id: string) {
  await prismaHard.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.meetingAttendee.deleteMany({ where: { meetingId: id } })
    await tx.meetingActionItem.deleteMany({ where: { meetingId: id } })
    await tx.activityLog.deleteMany({ where: { entityType: 'MEETING', entityId: id } })
    await tx.meeting.delete({ where: { id } })
  })
}
