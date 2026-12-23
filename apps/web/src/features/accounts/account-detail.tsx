import { TeamsPanel } from '@/features/microsoft-teams'
import { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAccountDetail, useDeleteAccount } from '@/features/accounts/api'
import { AccountFormDialog } from '@/features/accounts/components/account-form-dialog'
import { ContactFormDialog } from '@/features/accounts/components/contact-form-dialog'
import { OverviewTab } from '@/features/accounts/components/overview-tab'
import { ProjectsTab } from '@/features/accounts/components/projects-tab'
import { OpportunitiesTab } from '@/features/accounts/components/opportunities-tab'
import { ConversationsTab } from '@/features/accounts/components/conversations-tab'
import { FilesTab } from '@/features/accounts/components/files-tab'
import { VaultTab } from '@/features/accounts/components/vault-tab'
import { DocsEntityTab } from '@/features/docs/components/docs-entity-tab'
import type { AccountContact } from '@agencyos/types'

const tabs = [
  'Overview',
  'Projects',
  'Opportunities',
  'Conversations',
  'Teams',
  'Files',
  'Docs',
  'Vault',
] as const

export function AccountDetail() {
  const { id } = useParams<{ id: string }>()
  const [activeTab, setActiveTab] = useState<string>('Overview')
  const [showEdit, setShowEdit] = useState(false)
  const [showAddContact, setShowAddContact] = useState(false)
  const [editContact, setEditContact] = useState<AccountContact | undefined>(undefined)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const deleteMutation = useDeleteAccount({
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      toast.success('Account deleted')
      navigate('/accounts')
    },
    onError: () => toast.error('Failed to delete account'),
  })

  const { data: client, isLoading } = useAccountDetail(id)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-border border-t-ink rounded-full animate-spin" />
      </div>
    )
  }

  if (!client) {
    return (
      <div className="flex flex-col items-center justify-center h-64">
        <p className="text-muted text-sm">Account not found</p>
        <Link to="/accounts" className="text-sm text-ink underline mt-2">
          Back to Accounts
        </Link>
      </div>
    )
  }

  return (
    <div>
      <nav className="flex items-center gap-2 text-sm text-muted mb-3">
        <Link to="/accounts" className="hover:text-ink transition-colors">
          Accounts
        </Link>
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="9 18 15 12 9 6" />
        </svg>
        <span className="text-ink">{client.name}</span>
      </nav>

      <div className="border-b border-border flex flex-wrap overflow-x-auto items-center gap-0 mb-6">
        {tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`border-b-2 text-sm px-4 pb-3 pt-1 transition-colors ${
              activeTab === tab
                ? 'border-ink text-ink font-medium'
                : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === 'Overview' ? (
        <OverviewTab
          client={client}
          confirmDelete={confirmDelete}
          isDeleting={deleteMutation.isPending}
          onEdit={() => setShowEdit(true)}
          onDeleteRequest={() => setConfirmDelete(true)}
          onDeleteCancel={() => setConfirmDelete(false)}
          onDeleteConfirm={() => deleteMutation.mutate(client.id)}
          onAddContact={() => setShowAddContact(true)}
          onEditContact={(contact) => setEditContact(contact)}
        />
      ) : activeTab === 'Projects' ? (
        <ProjectsTab accountId={client.id} />
      ) : activeTab === 'Opportunities' ? (
        <OpportunitiesTab accountId={client.id} />
      ) : activeTab === 'Conversations' ? (
        <ConversationsTab accountId={client.id} />
      ) : activeTab === 'Teams' ? (
        <TeamsPanel key={client.id} accountId={client.id} />
      ) : activeTab === 'Files' ? (
        <FilesTab accountId={client.id} accountName={client.name} />
      ) : activeTab === 'Docs' ? (
        <DocsEntityTab entityType="account" entityId={client.id} />
      ) : activeTab === 'Vault' ? (
        <VaultTab accountId={client.id} />
      ) : null}

      <AccountFormDialog open={showEdit} onClose={() => setShowEdit(false)} account={client} />
      <ContactFormDialog
        open={showAddContact}
        onClose={() => setShowAddContact(false)}
        accountId={client.id}
      />
      <ContactFormDialog
        open={!!editContact}
        onClose={() => setEditContact(undefined)}
        accountId={client.id}
        contact={editContact}
      />
    </div>
  )
}
