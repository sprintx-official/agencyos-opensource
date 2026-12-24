import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getOpportunityStatusesForType } from '@agencyos/types'
import {
  useAccountContacts,
  useCreateAccountForOpportunity,
  useLinkOpportunityContact,
} from '../api'
import type { OpportunityInfo } from '../types'
import { opportunityStatusBadge } from '@/shared/lib/constants'

interface OpportunityContextMenuProps {
  opportunity: OpportunityInfo
  position: { x: number; y: number }
  onClose: () => void
  onStatusChange: (id: string, status: string) => void
  onDelete: (id: string) => void
  onOpenDetail: (opportunity: OpportunityInfo) => void
}

export function OpportunityContextMenu({
  opportunity,
  position,
  onClose,
  onStatusChange,
  onDelete,
  onOpenDetail,
}: OpportunityContextMenuProps) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [showContactSubmenu, setShowContactSubmenu] = useState(false)
  const [contactSearch, setContactSearch] = useState('')
  const [deleteConfirm, setDeleteConfirm] = useState(false)

  const { data: contactsData } = useAccountContacts(opportunity.accountId, {
    enabled: showContactSubmenu && !!opportunity.accountId,
    staleTime: 30_000,
  })

  const contacts = contactsData ?? []
  const filteredContacts = contactSearch
    ? contacts.filter((c) => c.name.toLowerCase().includes(contactSearch.toLowerCase()))
    : contacts

  const linkContactMutation = useLinkOpportunityContact<string | null>(opportunity.id, (id) => id, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['opportunities-pipeline'] })
      queryClient.invalidateQueries({ queryKey: ['opportunities-inbox'] })
      queryClient.invalidateQueries({ queryKey: ['opportunities-inbox-count'] })
      queryClient.invalidateQueries({ queryKey: ['opportunities-list'] })
      toast.success(opportunity.accountContactId ? 'Contact unlinked' : 'Contact linked')
      onClose()
    },
    onError: () => toast.error('Failed to update contact link'),
  })

  const createAccountMutation = useCreateAccountForOpportunity(
    opportunity.id,
    () => {
      const meta = opportunity.metadata ?? {}
      return {
        name: opportunity.title || 'Unknown Account',
        country: (meta.clientCountry as string) || '',
        notes: `Created from opportunity: ${opportunity.title}`,
      }
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['opportunities-pipeline'] })
        queryClient.invalidateQueries({ queryKey: ['opportunities-inbox'] })
        queryClient.invalidateQueries({ queryKey: ['opportunities-inbox-count'] })
        queryClient.invalidateQueries({ queryKey: ['opportunities-list'] })
        queryClient.invalidateQueries({ queryKey: ['accounts'] })
        toast.success('Account created and linked')
        onClose()
      },
      onError: () => toast.error('Failed to create account'),
    },
  )

  const itemCls = 'w-full text-left px-3 py-1.5 text-xs text-ink hover:bg-warm transition-colors'

  const maxX = window.innerWidth - 220
  const maxY = window.innerHeight - 300
  const x = Math.min(position.x, maxX)
  const y = Math.min(position.y, maxY)

  return (
    <div
      className="fixed inset-0 z-40"
      onClick={onClose}
      onContextMenu={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div
        className="fixed z-50 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[180px]"
        style={{ left: x, top: y }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className={itemCls}
          onClick={() => {
            onOpenDetail(opportunity)
            onClose()
          }}
        >
          View Details
        </button>

        <div className="my-1 border-t border-border" />

        <p className="px-3 py-1 text-[10px] font-medium text-muted uppercase tracking-wider">
          Change Status
        </p>
        {getOpportunityStatusesForType(opportunity.type)
          .filter((s) => s !== opportunity.status)
          .map((status) => {
            const badge = opportunityStatusBadge[status]
            return (
              <button
                key={status}
                className={itemCls}
                onClick={() => {
                  onStatusChange(opportunity.id, status)
                  onClose()
                }}
              >
                <span
                  className={`inline-block w-2 h-2 rounded-full mr-2 ${badge?.bg ?? 'bg-gray-200'}`}
                />
                {badge?.label ?? status}
              </button>
            )
          })}

        <div className="my-1 border-t border-border" />

        <div className="relative">
          <button className={itemCls} onClick={() => setShowContactSubmenu((v) => !v)}>
            {opportunity.accountContactId
              ? `Linked: ${opportunity.accountContact?.name ?? 'Contact'}`
              : 'Link Contact'}
            <span className="float-right text-muted">&#9656;</span>
          </button>

          {showContactSubmenu && (
            <div
              className="absolute left-full top-0 ml-1 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[200px] max-h-[260px] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <input
                type="text"
                placeholder="Search contacts..."
                className="w-full px-3 py-1.5 text-xs border-b border-border outline-none bg-transparent"
                value={contactSearch}
                onChange={(e) => setContactSearch(e.target.value)}
                autoFocus
              />
              {opportunity.accountContactId && (
                <button
                  data-manage="opportunities"
                  className="w-full text-left px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 transition-colors"
                  onClick={() => linkContactMutation.mutate(null)}
                >
                  Unlink Contact
                </button>
              )}
              {!opportunity.accountId && (
                <p className="px-3 py-2 text-xs text-muted">No client selected</p>
              )}
              {opportunity.accountId && filteredContacts.length === 0 && (
                <p className="px-3 py-2 text-xs text-muted">No contacts found</p>
              )}
              {filteredContacts.map((contact) => (
                <button
                  key={contact.id}
                  className={itemCls}
                  onClick={() => linkContactMutation.mutate(contact.id)}
                >
                  {contact.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          data-manage="opportunities"
          className={itemCls}
          onClick={() => createAccountMutation.mutate()}
          disabled={createAccountMutation.isPending}
        >
          {createAccountMutation.isPending ? 'Creating...' : 'Create Account from this'}
        </button>

        <div className="my-1 border-t border-border" />

        {opportunity.sourceUrl && (
          <button
            className={itemCls}
            onClick={() => {
              window.open(opportunity.sourceUrl!, '_blank')
              onClose()
            }}
          >
            Open Source URL
          </button>
        )}

        {opportunity.conversationId && (
          <button
            className={itemCls}
            onClick={() => {
              navigate(`/conversations/${opportunity.conversationId}`)
              onClose()
            }}
          >
            View in Chat
          </button>
        )}

        {(opportunity.sourceUrl || opportunity.conversationId) && (
          <div className="my-1 border-t border-border" />
        )}

        <button
          data-manage="opportunities"
          className={`w-full text-left px-3 py-1.5 text-xs transition-colors ${
            deleteConfirm
              ? 'text-red-700 bg-red-50 hover:bg-red-100 font-medium'
              : 'text-red-600 hover:bg-red-50'
          }`}
          onClick={() => {
            if (deleteConfirm) {
              onDelete(opportunity.id)
              onClose()
            } else {
              setDeleteConfirm(true)
            }
          }}
        >
          {deleteConfirm ? 'Confirm Delete?' : 'Delete'}
        </button>
      </div>
    </div>
  )
}
