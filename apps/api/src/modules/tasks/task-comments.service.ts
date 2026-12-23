import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import type { TaskCommentMetadata } from './task-comment-content'
import { hydrateTaskComments } from './task-comment-content'
import { notifyTaskCommentMentions } from './task-comment-notifications'

const TASK_COMMENT_INCLUDE = {
  author: { select: USER_PUBLIC_SELECT },
  reactions: {
    include: { user: { select: USER_PUBLIC_SELECT } },
    orderBy: [{ createdAt: 'asc' as const }, { id: 'asc' as const }],
  },
}

export async function listTaskComments(taskId: string, viewerId: string, viewerRole: string) {
  const comments = await prisma.taskComment.findMany({
    where: { taskId, deletedAt: null },
    include: TASK_COMMENT_INCLUDE,
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  })
  return hydrateTaskComments(viewerId, viewerRole, comments)
}

export async function createTaskComment(
  taskId: string,
  authorId: string,
  viewerRole: string,
  content: string,
  metadata: TaskCommentMetadata,
) {
  const comment = await prisma.taskComment.create({
    data: { taskId, authorId, content, metadata },
    include: TASK_COMMENT_INCLUDE,
  })
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: { title: true, projectId: true, assignedToId: true, type: true },
  })
  if (task) {
    const actorName = `${comment.author.firstName} ${comment.author.lastName}`
    await notifyTaskCommentMentions({
      actorId: authorId,
      actorName,
      recipientIds: metadata.mentions.userIds,
      taskId,
      commentId: comment.id,
      taskTitle: task.title,
      projectId: task.projectId,
    })
  }
  return (await hydrateTaskComments(authorId, viewerRole, [comment]))[0]
}

async function findScopedComment(taskId: string, commentId: string) {
  return prisma.taskComment.findFirst({
    where: { id: commentId, taskId, deletedAt: null },
    select: { id: true },
  })
}

export async function addTaskCommentReaction(
  taskId: string,
  commentId: string,
  userId: string,
  emoji: string,
) {
  if (!(await findScopedComment(taskId, commentId))) return null
  return prisma.taskCommentReaction.upsert({
    where: { commentId_userId_emoji: { commentId, userId, emoji } },
    create: { commentId, userId, emoji },
    update: {},
    include: { user: { select: USER_PUBLIC_SELECT } },
  })
}

export async function removeTaskCommentReaction(
  taskId: string,
  commentId: string,
  userId: string,
  emoji: string,
) {
  if (!(await findScopedComment(taskId, commentId))) return false
  await prisma.taskCommentReaction.deleteMany({ where: { commentId, userId, emoji } })
  return true
}
