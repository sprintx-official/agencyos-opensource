import { api } from '@/shared/lib/api'

export async function createMessageReminder(input: {
  messageId: string
  remindAt: string
  assigneeIds: string[]
}) {
  await api.post('/calendar/message-reminders', input)
}
