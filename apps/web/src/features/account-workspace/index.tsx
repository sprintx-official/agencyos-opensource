import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuthStore } from '@/shared/lib/auth'
import { Spinner } from '@/shared/components/spinner'
import { AccountFormDialog } from '@/features/accounts/components/account-form-dialog'
import { ContactFormDialog } from '@/features/accounts/components/contact-form-dialog'
import { AccountWorkspaceSidebar } from './components/account-workspace-sidebar'
import { AccountTabStrip } from './components/account-tab-strip'
import { AccountWorkspacePane } from './components/account-workspace-pane'
import { useAccountSidebar } from './hooks/use-account-sidebar'
import { useAccountConversations } from './hooks/use-account-conversations'
import { useDeleteWorkspaceAccount, useWorkspaceAccount } from './hooks/use-account-workspace-data'
import { buildAccountTabs, defaultAccountTabKey, resolveAccountTab, tabKey } from './account-tabs'
import {
  OWNER_SCOPE_PARAM,
  ownerScopeFromParam,
  withOwnerScope,
  type AccountOwnerScope,
} from './account-owner-scope'
import type { AccountContact } from '@agencyos/types'

export function AccountWorkspace() {
  const { accountId } = useParams<{ accountId?: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const meId = useAuthStore((s) => s.user?.id)
  const owner = ownerScopeFromParam(searchParams.get(OWNER_SCOPE_PARAM))

  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [showEdit, setShowEdit] = useState(false)
  const [showAddContact, setShowAddContact] = useState(false)
  const [editContact, setEditContact] = useState<AccountContact | undefined>(undefined)

  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(searchInput.trim()), 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  const sidebar = useAccountSidebar(searchQuery, owner)

  const firstAccountId = sidebar.accounts[0]?.id
  useEffect(() => {
    if (accountId || !firstAccountId) return
    if (!window.matchMedia('(min-width: 768px)').matches) return
    const query = withOwnerScope(new URLSearchParams(), owner).toString()
    navigate(`/accounts/workspace/${firstAccountId}${query ? `?${query}` : ''}`, { replace: true })
  }, [accountId, firstAccountId, owner, navigate])

  const { data: account, isLoading: accountLoading } = useWorkspaceAccount(accountId)

  const { data: conversations = [], teamsError, retryTeams } = useAccountConversations(accountId)

  const tabs = useMemo(() => buildAccountTabs(conversations), [conversations])
  const activeTab = resolveAccountTab(searchParams.get('tab'), tabs)
  const activeKey = activeTab ? tabKey(activeTab) : defaultAccountTabKey(tabs)

  const deleteMutation = useDeleteWorkspaceAccount(accountId, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      queryClient.invalidateQueries({ queryKey: ['account-workspace'] })
      toast.success('Account deleted')
      navigate('/accounts/workspace')
    },
    onError: () => toast.error('Failed to delete account'),
  })

  const selectTab = (key: string) => {
    const next = new URLSearchParams(searchParams)
    next.set('tab', key)
    setSearchParams(next, { replace: true })
  }

  const setOwner = (next: AccountOwnerScope) => {
    setSearchParams(withOwnerScope(searchParams, next), { replace: true })
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex flex-1 overflow-hidden">
        <AccountWorkspaceSidebar
          accounts={sidebar.accounts}
          selectedId={accountId ?? null}
          isLoading={sidebar.isLoading}
          hasMore={!!sidebar.hasMore}
          isFetchingMore={sidebar.isFetchingMore}
          searchInput={searchInput}
          owner={owner}
          onSearchInput={setSearchInput}
          onOwnerChange={setOwner}
          onSelect={(next) => {
            const query = withOwnerScope(new URLSearchParams(), owner).toString()
            navigate(`/accounts/workspace/${next.id}${query ? `?${query}` : ''}`)
          }}
          onLoadMore={sidebar.loadMore}
          onCreateAccount={() => setShowCreate(true)}
        />

        <div
          className={`flex-1 flex flex-col overflow-hidden bg-surface ${
            accountId ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!accountId ? (
            <div className="flex-1 flex items-center justify-center">
              {sidebar.isLoading || firstAccountId ? (
                <Spinner />
              ) : (
                <p className="text-sm text-muted">No accounts to show</p>
              )}
            </div>
          ) : accountLoading || !account ? (
            <div className="flex-1 flex items-center justify-center">
              <Spinner />
            </div>
          ) : (
            <>
              <div className="px-4 pt-3 pb-2 bg-white">
                <h2 className="text-sm font-semibold text-ink truncate">{account.name}</h2>
              </div>
              {teamsError && (
                <p role="alert" className="px-4 py-2 text-xs text-red-600">
                  Could not load Teams chats.{' '}
                  <button className="underline" onClick={() => void retryTeams()}>
                    Retry
                  </button>
                </p>
              )}
              <AccountTabStrip tabs={tabs} activeKey={activeKey} onSelect={selectTab} />
              {activeTab && (
                <AccountWorkspacePane
                  tab={activeTab}
                  account={account}
                  meId={meId}
                  onEdit={() => setShowEdit(true)}
                  onDelete={() => deleteMutation.mutate()}
                  isDeleting={deleteMutation.isPending}
                  onAddContact={() => setShowAddContact(true)}
                  onEditContact={setEditContact}
                />
              )}
            </>
          )}
        </div>
      </div>

      <AccountFormDialog open={showCreate} onClose={() => setShowCreate(false)} />

      {account && (
        <>
          <AccountFormDialog open={showEdit} onClose={() => setShowEdit(false)} account={account} />
          <ContactFormDialog
            open={showAddContact}
            onClose={() => setShowAddContact(false)}
            accountId={account.id}
          />
          <ContactFormDialog
            open={!!editContact}
            onClose={() => setEditContact(undefined)}
            accountId={account.id}
            contact={editContact}
          />
        </>
      )}
    </div>
  )
}
