import { ChannelShareDialog } from '@/features/channels/components/channel-share-dialog'
import { ProjectMembersDialog } from './project-members-dialog'

interface ChatMemberDialogsProps {
  channelMode: boolean
  projectMode: boolean
  conversationId: string
  projectId?: string
  readOnly?: boolean
  onClose: () => void
}

export function ChatMemberDialogs({
  channelMode,
  projectMode,
  conversationId,
  projectId,
  readOnly,
  onClose,
}: ChatMemberDialogsProps) {
  if (channelMode) {
    return <ChannelShareDialog channelId={conversationId} readOnly={readOnly} onClose={onClose} />
  }
  if (projectMode && projectId) {
    return <ProjectMembersDialog open projectId={projectId} readOnly={readOnly} onClose={onClose} />
  }
  return null
}
