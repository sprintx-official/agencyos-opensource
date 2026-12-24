import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAccountContacts, useLinkOpportunityContact, type AccountContactOption } from '../api'
import type { OpportunityInfo } from '../types'

interface OpportunityContactLinkProps {
  opportunityId: string
  accountId: string | null
  accountContact: { id: string; name: string } | null
  fieldLabelClass: string
  fieldValueClass: string
  inline?: boolean
  onUpdated?: (opportunity: OpportunityInfo) => void
}

export function OpportunityContactLink({
  opportunityId,
  accountId,
  accountContact,
  fieldLabelClass,
  fieldValueClass,
  inline = false,
  onUpdated,
}: OpportunityContactLinkProps) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)

  const contactsQuery = useAccountContacts(accountId, { enabled: open && !!accountId })

  const linkMutation = useLinkOpportunityContact<AccountContactOption | null>(
    opportunityId,
    (contact) => contact?.id ?? null,
    {
      onSuccess: (res) => {
        queryClient.invalidateQueries({ queryKey: ['opportunities-pipeline'] })
        queryClient.invalidateQueries({ queryKey: ['opportunities-inbox'] })
        queryClient.invalidateQueries({ queryKey: ['opportunities-inbox-count'] })
        queryClient.invalidateQueries({ queryKey: ['opportunities-list'] })
        queryClient.invalidateQueries({ queryKey: ['fiverr-dashboard'] })
        onUpdated?.(res.data.data)
        toast.success(accountContact ? 'Contact unlinked' : 'Contact linked')
        setOpen(false)
      },
      onError: () => toast.error('Failed to update contact'),
    },
  )

  return (
    <div className={inline ? 'relative' : 'flex items-center justify-between py-1.5'}>
      {!inline && <span className={fieldLabelClass}>Contact</span>}
      {accountContact ? (
        <div className="flex items-center gap-1.5">
          <span className={fieldValueClass}>{accountContact.name}</span>
          <button
            data-manage="opportunities"
            onClick={() => linkMutation.mutate(null)}
            className="text-[10px] text-muted hover:text-red-500 transition-colors"
          >
            unlink
          </button>
        </div>
      ) : accountId ? (
        <div className="relative">
          <button
            data-manage="opportunities"
            onClick={() => setOpen(!open)}
            className="text-xs text-accent hover:underline"
          >
            Link Contact
          </button>
          {open && (
            <div className="absolute right-0 top-full mt-1 z-10 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[160px]">
              {(contactsQuery.data ?? []).length === 0 && (
                <p className="px-3 py-1.5 text-xs text-muted">No contacts</p>
              )}
              {(contactsQuery.data ?? []).map((c) => (
                <button
                  key={c.id}
                  onClick={() => linkMutation.mutate(c)}
                  className="w-full text-left px-3 py-1.5 text-xs text-ink hover:bg-warm transition-colors"
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <span className={`${fieldValueClass} text-muted font-normal`}>No client selected</span>
      )}
    </div>
  )
}
