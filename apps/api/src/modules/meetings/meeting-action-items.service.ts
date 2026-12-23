import { prisma } from '../../shared/lib/prisma'
import { USER_SELECT } from '../../shared/lib/prisma-selects'

export async function createActionItem(meetingId: string, title: string, assignedToId: string) {
  return prisma.meetingActionItem.create({
    data: { meetingId, title, assignedToId },
    include: {
      assignedTo: { select: USER_SELECT },
    },
  })
}

export async function findActionItem(actionItemId: string, meetingId: string) {
  return prisma.meetingActionItem.findFirst({ where: { id: actionItemId, meetingId } })
}

export async function updateActionItem(
  actionItemId: string,
  data: { title?: string; assignedToId?: string; isCompleted?: boolean },
) {
  const updateData: { title?: string; assignedToId?: string; isCompleted?: boolean } = {}
  if (data.title !== undefined) updateData.title = data.title
  if (data.assignedToId !== undefined) updateData.assignedToId = data.assignedToId
  if (data.isCompleted !== undefined) updateData.isCompleted = data.isCompleted

  return prisma.meetingActionItem.update({
    where: { id: actionItemId },
    data: updateData,
    include: {
      assignedTo: { select: USER_SELECT },
    },
  })
}

export async function deleteActionItem(actionItemId: string) {
  return prisma.meetingActionItem.delete({ where: { id: actionItemId } })
}
