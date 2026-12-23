import { TeamsReader } from '@/features/microsoft-teams/teams-reader'
import type { ConversationInfo } from '../types'
import { MessageThread } from './message-thread'
import { EmptyConversationState } from './empty-conversation-state'
import { ProjectChat } from '@/features/projects/components/project-chat/project-chat'

interface ConversationDetailPaneProps {
  selectedConv: ConversationInfo | null
  meId?: string
  canManageChannel: boolean
  targetMessageId: string | null
  showViewTabs?: boolean
  onBack: () => void
  onRenameChannel: (id: string, name: string) => void
  onTargetScrolled: () => void
}

export function ConversationDetailPane({
  selectedConv,
  meId,
  canManageChannel,
  targetMessageId,
  showViewTabs = true,
  onBack,
  onRenameChannel,
  onTargetScrolled,
}: ConversationDetailPaneProps) {
  const containerClass = `flex-1 flex flex-col overflow-hidden bg-surface ${
    selectedConv ? 'flex' : 'hidden md:flex'
  }`

  if (!selectedConv) {
    return (
      <div className={containerClass}>
        <EmptyConversationState />
      </div>
    )
  }

  return (
    <div className={containerClass}>
      <div className="flex flex-col h-full">
        <div className="flex-1 overflow-hidden">
          {selectedConv.teamsChatId ? (
            <TeamsReader key={selectedConv.id} conversation={selectedConv} onBack={onBack} />
          ) : selectedConv.type === 'PROJECT_CHAT' && selectedConv.projectId ? (
            <ProjectChat
              key={selectedConv.id}
              projectId={selectedConv.projectId}
              conversationId={selectedConv.id}
              projectName={selectedConv.project?.name}
              onBack={onBack}
              autoFocus
              viewTabs={showViewTabs}
            />
          ) : selectedConv.type === 'CHANNEL' ? (
            <ProjectChat
              key={selectedConv.id}
              conversationId={selectedConv.id}
              channelTitle={selectedConv.title ?? 'Channel'}
              canManageChannel={canManageChannel}
              onRenameChannel={(name) => onRenameChannel(selectedConv.id, name)}
              onBack={onBack}
              autoFocus
            />
          ) : selectedConv.type === 'DIRECT' ? (
            (() => {
              const other = selectedConv.members?.find((m) => m.userId !== meId)?.user
              const dmTitle = other ? `${other.firstName} ${other.lastName}` : 'Direct message'
              return (
                <ProjectChat
                  key={selectedConv.id}
                  conversationId={selectedConv.id}
                  dmTitle={dmTitle}
                  onBack={onBack}
                  autoFocus
                  viewTabs={showViewTabs}
                />
              )
            })()
          ) : (
            <MessageThread
              key={selectedConv.id}
              conv={selectedConv}
              targetMessageId={targetMessageId}
              onTargetScrolled={onTargetScrolled}
              onBack={onBack}
            />
          )}
        </div>
      </div>
    </div>
  )
}
