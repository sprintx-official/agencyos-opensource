import { TaskCreateModal } from '@/features/tasks/components/task-create-modal'
import { useMessageToTaskStore } from './message-to-task-store'

export function MessageToTaskModal() {
  const isOpen = useMessageToTaskStore((state) => state.isOpen)
  const draft = useMessageToTaskStore((state) => state.draft)
  const close = useMessageToTaskStore((state) => state.close)

  if (!isOpen || !draft) return null

  return <TaskCreateModal initialValues={draft} onClose={close} />
}
