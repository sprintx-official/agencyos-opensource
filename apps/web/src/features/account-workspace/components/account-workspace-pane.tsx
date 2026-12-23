import { TeamsPanel } from '@/features/microsoft-teams'
import { useState } from 'react'
import { ConversationDetailPane } from '@/features/conversations/components/conversation-detail-pane'
import { OverviewTab } from '@/features/accounts/components/overview-tab'
import { ProjectsTab } from '@/features/accounts/components/projects-tab'
import { OpportunitiesTab } from '@/features/accounts/components/opportunities-tab'
import { FilesTab } from '@/features/accounts/components/files-tab'
import { VaultTab } from '@/features/accounts/components/vault-tab'
import { DocsEntityTab } from '@/features/docs/components/docs-entity-tab'
import { TasksWorkspace } from '@/features/tasks/components/tasks-workspace'
import { AccountMeetingsTab } from './account-meetings-tab'
import type { AccountTab } from '../account-tabs'
import type { Account, AccountContact } from '@agencyos/types'

interface Props {
  tab: AccountTab
  account: Account
  meId?: string
  isDeleting: boolean
  onEdit: () => void
  onDelete: () => void
  onAddContact: () => void
  onEditContact: (contact: AccountContact) => void
}

export function AccountWorkspacePane({
  tab,
  account,
  meId,
  isDeleting,
  onEdit,
  onDelete,
  onAddContact,
  onEditContact,
}: Props) {
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (tab.kind === 'conversation') {
    return (
      <ConversationDetailPane
        key={tab.id}
        selectedConv={tab.conversation}
        meId={meId}
        canManageChannel={false}
        targetMessageId={null}
        showViewTabs={false}
        onBack={() => {}}
        onRenameChannel={() => {}}
        onTargetScrolled={() => {}}
      />
    )
  }

  if (tab.id === 'teams') {
    return (
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden px-5 py-4">
        <TeamsPanel key={account.id} accountId={account.id} fillHeight />
      </div>
    )
  }

  if (tab.id === 'tasks') {
    return (
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden px-5 py-4">
        <TasksWorkspace embedded accountId={account.id} />
      </div>
    )
  }

  if (tab.id === 'docs') {
    return (
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden px-5 py-4">
        <DocsEntityTab entityType="account" entityId={account.id} />
      </div>
    )
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
      {tab.id === 'overview' ? (
        <OverviewTab
          client={account}
          confirmDelete={confirmDelete}
          isDeleting={isDeleting}
          onEdit={onEdit}
          onDeleteRequest={() => setConfirmDelete(true)}
          onDeleteCancel={() => setConfirmDelete(false)}
          onDeleteConfirm={onDelete}
          onAddContact={onAddContact}
          onEditContact={onEditContact}
        />
      ) : tab.id === 'meetings' ? (
        <AccountMeetingsTab accountId={account.id} />
      ) : tab.id === 'projects' ? (
        <ProjectsTab accountId={account.id} />
      ) : tab.id === 'opportunities' ? (
        <OpportunitiesTab accountId={account.id} />
      ) : tab.id === 'files' ? (
        <FilesTab accountId={account.id} accountName={account.name} />
      ) : tab.id === 'vault' ? (
        <VaultTab accountId={account.id} />
      ) : null}
    </div>
  )
}
