import { VersionHistoryView } from '@/features/version-history'

interface TaskDescriptionVersionHistoryProps {
  taskId: string
  title: string
  onClose: () => void
  onRestored: () => void
}

export function TaskDescriptionVersionHistory({
  taskId,
  title,
  onClose,
  onRestored,
}: TaskDescriptionVersionHistoryProps) {
  return (
    <VersionHistoryView
      subject={{ kind: 'TASK_DESCRIPTION', id: taskId }}
      currentTitle={title}
      onClose={onClose}
      onRestored={onRestored}
    />
  )
}
