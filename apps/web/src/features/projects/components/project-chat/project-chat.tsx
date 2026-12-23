import { useEffect, useState } from 'react'
import { Spinner } from '@/shared/components/spinner'
import { useEnsureProjectChat } from './api/ensure-project-chat'
import { ProjectChatContent } from './project-chat-content'

interface ProjectChatProps {
  projectId?: string
  conversationId?: string
  projectName?: string
  channelTitle?: string
  dmTitle?: string
  canManageChannel?: boolean
  onRenameChannel?: (name: string) => void
  onBack?: () => void
  autoFocus?: boolean
  viewTabs?: boolean
}

export function ProjectChat({
  projectId,
  conversationId,
  projectName,
  channelTitle,
  dmTitle,
  canManageChannel,
  onRenameChannel,
  onBack,
  autoFocus,
  viewTabs,
}: ProjectChatProps) {
  const { mutate: ensureProjectChat } = useEnsureProjectChat()
  const [resolvedConvId, setResolvedConvId] = useState<string | undefined>(conversationId)

  useEffect(() => {
    if (conversationId) {
      setResolvedConvId(conversationId)
      return
    }
    if (projectId) {
      ensureProjectChat(projectId, {
        onSuccess: (conversation) => setResolvedConvId(conversation.id),
      })
    }
  }, [conversationId, ensureProjectChat, projectId])

  if (!resolvedConvId) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted">
        <Spinner />
      </div>
    )
  }

  return (
    <ProjectChatContent
      conversationId={resolvedConvId}
      projectId={projectId}
      projectName={projectName}
      channelTitle={channelTitle}
      dmTitle={dmTitle}
      canManageChannel={canManageChannel}
      onRenameChannel={onRenameChannel}
      onBack={onBack}
      autoFocus={autoFocus}
      viewTabs={viewTabs}
    />
  )
}
