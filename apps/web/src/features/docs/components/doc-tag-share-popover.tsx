import { useState, useRef, useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import { SelectMenu } from '@/shared/components/select-menu'
import { useClickOutside } from '@/shared/hooks/use-click-outside'
import { useShareDocTag, useRemoveDocTagShare } from '../hooks/use-doc-sharing'
import { useDocTags } from '../hooks/use-doc-tags'
import { docsApi } from '../api/docs-api'
import { useDocUsers } from '../hooks/use-doc-lookups'

interface DocTagSharePopoverProps {
  tagId: string
  open: boolean
  onClose: () => void
}

type Permission = 'VIEW' | 'EDIT'

export function DocTagSharePopover({ tagId, open, onClose }: DocTagSharePopoverProps) {
  const panelRef = useRef<HTMLDivElement>(null)

  const [search, setSearch] = useState('')
  const [selectedUserId, setSelectedUserId] = useState('')
  const [permission, setPermission] = useState<Permission>('VIEW')

  const handleClose = useCallback(onClose, [onClose])
  useClickOutside(panelRef, handleClose)

  const shareTag = useShareDocTag()
  const removeTagShare = useRemoveDocTagShare()

  const { data: allTags = [] } = useDocTags()
  const tag = allTags.find((t) => t.id === tagId)

  const { data: users = [] } = useDocUsers(open)

  const { data: currentShares = [] } = useQuery({
    queryKey: ['doc-tags', tagId, 'shares'],
    queryFn: () => docsApi.getTagShares(tagId),
    enabled: open,
  })

  const sharedUserIds = new Set(currentShares.map((s) => s.userId))

  const filteredUsers = users.filter((u) => {
    if (sharedUserIds.has(u.id)) return false
    if (!search.trim()) return true
    const term = search.toLowerCase()
    return (
      u.firstName.toLowerCase().includes(term) ||
      u.lastName.toLowerCase().includes(term) ||
      (u.email ?? '').toLowerCase().includes(term)
    )
  })

  function handleAdd() {
    if (!selectedUserId) return
    shareTag.mutate(
      { tagId, users: [{ userId: selectedUserId, permission }] },
      {
        onSuccess: () => {
          setSelectedUserId('')
          setSearch('')
          setPermission('VIEW')
        },
      },
    )
  }

  if (!open) return null

  return (
    <div
      ref={panelRef}
      className="absolute z-50 bg-white border border-border rounded-xl shadow-xl flex flex-col"
      style={{ width: 300, maxHeight: 440 }}
    >
      <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-border flex-shrink-0">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink">Share Tag</p>
          {tag && <p className="text-[11px] text-muted truncate">{tag.name}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-muted hover:text-ink transition-colors p-1 rounded-md hover:bg-surface flex-shrink-0 ml-2"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      <div className="overflow-y-auto flex-1 px-4 py-3 space-y-3">
        <div>
          <p className="text-[10px] font-medium text-muted uppercase tracking-wider mb-1.5">
            Add user
          </p>
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setSelectedUserId('')
            }}
            placeholder="Search by name or email"
            className="w-full px-3 py-2 border border-border rounded-lg text-xs text-ink placeholder-muted bg-surface outline-none focus:ring-2 focus:ring-ink/20 focus:border-ink/40 transition-all"
          />

          {search.trim() && filteredUsers.length > 0 && (
            <ul className="mt-1 border border-border rounded-lg overflow-hidden divide-y divide-border">
              {filteredUsers.slice(0, 5).map((u) => (
                <li key={u.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUserId(u.id)
                      setSearch(`${u.firstName} ${u.lastName}`)
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-ink hover:bg-surface transition-colors flex items-center gap-2"
                  >
                    <div className="w-5 h-5 rounded-full bg-surface border border-border flex items-center justify-center text-[9px] font-medium text-muted flex-shrink-0">
                      {u.firstName[0]}
                      {u.lastName[0]}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium truncate">
                        {u.firstName} {u.lastName}
                      </p>
                      {u.email && <p className="text-muted truncate">{u.email}</p>}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {search.trim() && filteredUsers.length === 0 && (
            <p className="mt-1 text-xs text-muted text-center py-2">No users found</p>
          )}
        </div>
        {selectedUserId && (
          <div className="flex items-center gap-2">
            <SelectMenu
              value={permission}
              onChange={setPermission}
              options={[
                { value: 'VIEW', label: 'Can view' },
                { value: 'EDIT', label: 'Can edit' },
              ]}
              ariaLabel="Permission"
              className="flex-1 !min-w-0 !px-2.5 !py-1.5 !text-xs"
            />
            <button
              type="button"
              onClick={handleAdd}
              disabled={shareTag.isPending}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-ink text-white hover:bg-accent transition-colors disabled:opacity-40 flex-shrink-0"
            >
              {shareTag.isPending ? 'Adding...' : 'Add'}
            </button>
          </div>
        )}
        {currentShares.length > 0 && (
          <div>
            <p className="text-[10px] font-medium text-muted uppercase tracking-wider mb-1.5">
              Shared with
            </p>
            <ul className="space-y-1">
              {currentShares.map((share) => {
                const name = share.user
                  ? `${share.user.firstName} ${share.user.lastName}`
                  : share.userId
                return (
                  <li
                    key={share.userId}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-surface transition-colors"
                  >
                    <div className="w-6 h-6 rounded-full bg-surface border border-border flex items-center justify-center text-[9px] font-medium text-muted flex-shrink-0">
                      {name[0]}
                    </div>
                    <span className="flex-1 text-xs text-ink truncate">{name}</span>
                    <span className="text-[10px] text-muted flex-shrink-0">
                      {share.permission === 'EDIT' ? 'Edit' : 'View'}
                    </span>
                    <button
                      data-manage="docs"
                      type="button"
                      onClick={() => removeTagShare.mutate({ tagId, userId: share.userId })}
                      className="text-muted hover:text-red-500 transition-colors flex-shrink-0"
                      title="Remove access"
                    >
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
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {currentShares.length === 0 && (
          <p className="text-xs text-muted text-center py-1">Not shared with anyone yet</p>
        )}
      </div>
    </div>
  )
}
