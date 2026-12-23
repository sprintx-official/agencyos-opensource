import { ForwardMessageModal } from '@/features/forward-message/components/forward-message-modal'
import { MessageToTaskModal } from './message-to-task-modal'
import { MessageReminderPopover } from '@/features/message-reminders/message-reminder-popover'

export function MessageActionModals() {
  return (
    <>
      <ForwardMessageModal />
      <MessageToTaskModal />
      <MessageReminderPopover />
    </>
  )
}
