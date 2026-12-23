import { EntityActivityPanel } from '@/shared/components/entity-activity/entity-activity-panel'

interface ActivityTabProps {
  taskId: string
  projectId?: string | null
  accountId?: string | null
  canComment?: boolean
  panel?: boolean
}

export function ActivityTab({
  taskId,
  projectId,
  accountId,
  canComment = true,
  panel = false,
}: ActivityTabProps) {
  return (
    <EntityActivityPanel
      entityId={taskId}
      basePath={`/tasks/${taskId}`}
      cacheKey="task-timeline"
      commentsCacheKey="task-comments"
      projectId={projectId}
      accountId={accountId}
      canComment={canComment}
      panel={panel}
      testId={panel ? 'task-detail-activity' : undefined}
    />
  )
}
