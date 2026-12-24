import { Link } from 'react-router'
import { Plus, Search } from 'lucide-react'
import { Spinner } from '@/shared/components/spinner'
import { getAvatarColor, getInitials } from '@/shared/lib/utils'
import { LoadMoreButton } from '@/features/conversations/components/load-more-button'
import { ACCOUNT_VIEWS } from '@/features/accounts/account-views'
import { AccountOwnerPills } from './account-owner-pills'
import type { SidebarAccount } from '../hooks/use-account-sidebar'
import type { AccountOwnerScope } from '../account-owner-scope'

interface Props {
  accounts: SidebarAccount[]
  selectedId: string | null
  isLoading: boolean
  hasMore: boolean
  isFetchingMore: boolean
  searchInput: string
  owner: AccountOwnerScope
  onSearchInput: (value: string) => void
  onOwnerChange: (next: AccountOwnerScope) => void
  onSelect: (account: SidebarAccount) => void
  onLoadMore: () => void
  onCreateAccount: () => void
}

export function AccountWorkspaceSidebar({
  accounts,
  selectedId,
  isLoading,
  hasMore,
  isFetchingMore,
  searchInput,
  owner,
  onSearchInput,
  onOwnerChange,
  onSelect,
  onLoadMore,
  onCreateAccount,
}: Props) {
  return (
    <aside
      className={`w-full md:w-80 shrink-0 bg-white flex flex-col ${
        selectedId ? 'hidden md:flex' : 'flex'
      }`}
    >
      <div className="px-4 py-3 border-b border-border">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-base font-semibold text-ink">Accounts</h1>
          <button
            data-manage="accounts"
            type="button"
            onClick={onCreateAccount}
            title="New account"
            aria-label="New account"
            className="p-1.5 rounded hover:bg-warm text-muted hover:text-ink transition-colors"
          >
            <Plus className="size-4" />
          </button>
        </div>
        <div className="flex items-center gap-1 mb-3">
          {ACCOUNT_VIEWS.map((view) => (
            <Link
              key={view.key}
              to={view.path}
              className={`px-2 py-1 rounded-lg text-xs font-medium no-underline transition-colors ${
                view.key === 'workspace'
                  ? 'bg-warm text-ink'
                  : 'text-muted hover:text-ink hover:bg-warm/60'
              }`}
            >
              {view.label}
            </Link>
          ))}
        </div>

        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted" />
          <input
            value={searchInput}
            onChange={(e) => onSearchInput(e.target.value)}
            placeholder="Search accounts…"
            aria-label="Search accounts"
            className="w-full pl-7 pr-3 py-1.5 text-xs bg-surface border border-border rounded-lg outline-none focus:border-ink/40 placeholder:text-muted text-ink"
          />
        </div>

        <div className="pt-2">
          <AccountOwnerPills value={owner} onChange={onOwnerChange} />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : accounts.length === 0 ? (
          <p className="text-sm text-muted text-center py-8 px-4">
            {owner === 'me' && !searchInput ? 'No accounts you own yet' : 'No accounts found'}
          </p>
        ) : (
          <ul className="py-1">
            {accounts.map((account) => (
              <li key={account.id}>
                <button
                  type="button"
                  onClick={() => onSelect(account)}
                  aria-current={selectedId === account.id}
                  className={`w-full flex items-center gap-2 px-3 py-1 text-left border-l-2 transition-colors ${
                    selectedId === account.id
                      ? 'bg-warm border-l-ink'
                      : 'hover:bg-warm/50 border-l-transparent'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded flex items-center justify-center text-[10px] font-semibold shrink-0 ${getAvatarColor(
                      account.name,
                    )}`}
                  >
                    {getInitials(account.name)}
                  </span>
                  <span
                    className={`flex-1 min-w-0 truncate text-[13px] leading-6 ${
                      account.hasUnread ? 'font-semibold text-ink' : 'font-normal text-muted'
                    }`}
                  >
                    {account.name}
                  </span>
                  {account.hasUnread && (
                    <span
                      role="status"
                      aria-label="Unread messages"
                      className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0"
                    />
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}

        {hasMore && <LoadMoreButton onClick={onLoadMore} isFetching={isFetchingMore} />}
      </div>
    </aside>
  )
}
