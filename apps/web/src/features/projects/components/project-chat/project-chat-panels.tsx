import type { ComponentProps } from 'react'
import { ThreadPanel } from './thread-panel'
import { ChatMemberDialogs } from './chat-member-dialogs'
import { ConversationSettingsDialog } from './conversation-settings-dialog'

interface ProjectChatPanelsProps {
  thread: ComponentProps<typeof ThreadPanel> | null
  members: ComponentProps<typeof ChatMemberDialogs> | null
  settings: ComponentProps<typeof ConversationSettingsDialog> | null
}

export function ProjectChatPanels({ thread, members, settings }: ProjectChatPanelsProps) {
  return (
    <>
      {thread && (
        <>
          <div className="fixed inset-0 bg-black/20 z-10 md:hidden" onClick={thread.onClose} />
          <ThreadPanel {...thread} />
        </>
      )}
      {members && <ChatMemberDialogs {...members} />}
      {settings && <ConversationSettingsDialog {...settings} />}
    </>
  )
}
