import { dispatch } from '../notifications/notification-dispatcher'
import { getIO } from '../../shared/socket'
import { logger } from '../../shared/lib/logger'

export async function notifyTaskCommentMentions(input: {
  actorId: string
  actorName: string
  recipientIds: string[]
  taskId: string
  commentId: string
  taskTitle: string
  projectId: string | null
}) {
  const recipientIds = [...new Set(input.recipientIds)].filter((id) => id !== input.actorId)
  if (!recipientIds.length) return
  try {
    await dispatch(getIO(), {
      recipientIds,
      type: 'TASK_COMMENT_MENTION',
      persist: true,
      dedup: { entityType: 'TASK', entityId: `${input.taskId}:${input.commentId}` },
      payload: {
        title: `${input.actorName} mentioned you in a task`,
        body: input.taskTitle,
        tag: `task-comment-mention:${input.commentId}`,
        projectId: input.projectId,
        taskId: input.taskId,
      },
    })
  } catch (error) {
    logger.error({ error, taskId: input.taskId }, 'Task comment mention notification failed')
  }
}
