import { UserSelectCell } from '@/features/projects/deliverables-list/select-cells'
import type { TaskInfo } from '../types'
import { useAssignableUsers } from '../hooks/use-assignable-users'

export function TaskAssigneeCell({
  task,
  onSave,
}: {
  task: TaskInfo
  onSave: (value: string | null) => void
}) {
  const users = useAssignableUsers(task.projectId)
  const assignee = task.assignedTo
  const value = assignee
    ? {
        id: assignee.id,
        firstName: assignee.firstName,
        lastName: assignee.lastName,
        avatarUrl: assignee.avatarUrl,
      }
    : null

  return <UserSelectCell value={value} getUsers={() => users} onSave={onSave} />
}
