import { dispatch } from '../notifications/notification-dispatcher'
import { getIO } from '../../shared/socket'
import { logger } from '../../shared/lib/logger'

export async function notifyAssignee(
  actorId: string,
  assigneeId: string,
  taskId: string,
  taskTitle: string,
  projectId: string | null,
): Promise<void> {
  if (assigneeId === actorId) return
  try {
    await dispatch(getIO(), {
      recipientIds: [assigneeId],
      type: 'TASK_ASSIGNED',
      persist: true,
      payload: {
        title: 'You were assigned a task',
        body: taskTitle.substring(0, 200),
        tag: `task:${taskId}`,
        projectId,
        taskId,
      },
    })
  } catch (err) {
    logger.error({ err, taskId, assigneeId }, 'TASK_ASSIGNED dispatch failed')
  }
}
