import { prisma } from '../../shared/lib/prisma'
import { HttpError, notFound } from '../../shared/lib/http-error'
import { logTaskActivity } from './tasks.service'

export async function addTaskTag(userId: string, taskId: string, tagId: string) {
  const tag = await prisma.tag.findUnique({ where: { id: tagId } })
  if (!tag) throw notFound('Tag not found')

  let taskTag
  try {
    taskTag = await prisma.taskTag.create({ data: { taskId, tagId }, include: { tag: true } })
  } catch (err) {
    const code = (err as { code?: string }).code
    if (code === 'P2025') throw notFound('Record not found')
    if (code === 'P2002') throw new HttpError(409, 'CONFLICT', 'Tag already added to task')
    throw err
  }

  await logTaskActivity(userId, taskId, 'UPDATED', `Added tag "${tag.name}"`)
  return taskTag
}

export async function removeTaskTag(userId: string, taskId: string, tagId: string) {
  const taskTag = await prisma.taskTag.findUnique({
    where: { taskId_tagId: { taskId, tagId } },
    include: { tag: true },
  })
  if (!taskTag) throw notFound('Tag not attached')

  try {
    await prisma.taskTag.delete({ where: { taskId_tagId: { taskId, tagId } } })
  } catch (err) {
    if ((err as { code?: string }).code === 'P2025') throw notFound('Record not found')
    throw err
  }

  await logTaskActivity(userId, taskId, 'UPDATED', `Removed tag "${taskTag.tag.name}"`)
}
