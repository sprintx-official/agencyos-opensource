import { prisma } from '../../shared/lib/prisma'
import { notFound } from '../../shared/lib/http-error'
import { logTaskActivity } from './tasks.service'

const ITEM_NOT_FOUND = 'Checklist item not found'

function isMissingRecord(err: unknown): boolean {
  return (err as { code?: string }).code === 'P2025'
}

async function findItem(taskId: string, itemId: string) {
  const item = await prisma.taskChecklistItem.findFirst({ where: { id: itemId, taskId } })
  if (!item) throw notFound(ITEM_NOT_FOUND)
  return item
}

export async function createChecklistItem(
  userId: string,
  taskId: string,
  input: { title: string; order?: number },
) {
  const order = input.order ?? (await prisma.taskChecklistItem.count({ where: { taskId } }))
  const item = await prisma.taskChecklistItem.create({
    data: { taskId, title: input.title, order },
  })
  await logTaskActivity(userId, taskId, 'CREATED', `Added checklist item "${input.title}"`)
  return item
}

export async function updateChecklistItem(
  userId: string,
  taskId: string,
  itemId: string,
  input: { title?: string; isCompleted?: boolean },
) {
  const { title, isCompleted } = input
  const existing = await findItem(taskId, itemId)

  let item
  try {
    item = await prisma.taskChecklistItem.update({
      where: { id: itemId },
      data: {
        ...(title !== undefined && { title }),
        ...(isCompleted !== undefined && { isCompleted }),
      },
    })
  } catch (err) {
    if (isMissingRecord(err)) throw notFound(ITEM_NOT_FOUND)
    throw err
  }

  if (isCompleted !== undefined) {
    await logTaskActivity(
      userId,
      taskId,
      'COMPLETED',
      `${isCompleted ? 'Checked' : 'Unchecked'} "${item.title}"`,
    )
  }
  if (title !== undefined && title !== existing.title) {
    await logTaskActivity(
      userId,
      taskId,
      'UPDATED',
      `Renamed checklist item from "${existing.title}" to "${item.title}"`,
    )
  }
  return item
}

export async function deleteChecklistItem(userId: string, taskId: string, itemId: string) {
  await findItem(taskId, itemId)
  let item
  try {
    item = await prisma.taskChecklistItem.delete({ where: { id: itemId } })
  } catch (err) {
    if (isMissingRecord(err)) throw notFound(ITEM_NOT_FOUND)
    throw err
  }
  await logTaskActivity(userId, taskId, 'DELETED', `Removed checklist item "${item.title}"`)
}

export async function reorderChecklist(
  userId: string,
  taskId: string,
  items: { id: string; order: number }[],
) {
  const existing = await prisma.taskChecklistItem.findMany({
    where: { taskId, id: { in: items.map((item) => item.id) } },
    select: { id: true },
  })
  if (existing.length !== items.length) throw notFound(ITEM_NOT_FOUND)

  try {
    await prisma.$transaction(
      items.map((item) =>
        prisma.taskChecklistItem.update({ where: { id: item.id }, data: { order: item.order } }),
      ),
    )
  } catch (err) {
    if (isMissingRecord(err)) throw notFound(ITEM_NOT_FOUND)
    throw err
  }
  await logTaskActivity(userId, taskId, 'UPDATED', 'Reordered checklist')
}
