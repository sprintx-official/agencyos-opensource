import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { HoursSummaryCard } from '@/features/hours-sheet/components/hours-summary-card'
import { Link } from 'react-router'
import { toast } from 'sonner'
import {
  useAccountConversations,
  useAccountFiles,
  useAccountProjects,
  useDeleteContact,
} from '@/features/accounts/api'
import { projectStatusBadge, platformStyle } from '@/shared/lib/constants'
import { getInitials } from '@/shared/lib/utils'
import { relativeTimestamp } from '@/features/conversations/types'
import type { Account, AccountContact } from '@agencyos/types'
import { AccountSidebar } from './account-sidebar'
import { AccountInfoCard } from './account-info-card'

function ContactRow({
  contact,
  onEdit,
  onDelete,
  isDeleting,
}: {
  contact: AccountContact
  onEdit: () => void
  onDelete: () => void
  isDeleting: boolean
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)

  return (
    <div className="px-5 py-3.5 flex items-center gap-4 group">
      <div className="w-8 h-8 rounded-full bg-warm flex items-center justify-center text-xs font-medium text-accent shrink-0">
        {getInitials(contact.name)}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium">{contact.name}</p>
          {contact.isPrimary && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium bg-tag-green text-tag-green-text">
              Primary
            </span>
          )}
          {contact.role && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium bg-tag-blue text-tag-blue-text">
              {contact.role}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 mt-0.5">
          {contact.email && (
            <a
              href={`mailto:${contact.email}`}
              className="text-xs text-muted hover:text-ink transition-colors"
            >
              {contact.email}
            </a>
          )}
          {contact.phone && (
            <a
              href={`tel:${contact.phone}`}
              className="text-xs text-muted hover:text-ink transition-colors"
            >
              {contact.phone}
            </a>
          )}
        </div>
      </div>
      {confirmDelete ? (
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => {
              onDelete()
              setConfirmDelete(false)
            }}
            disabled={isDeleting}
            className="text-[11px] px-2 py-1 bg-tag-red text-tag-red-text rounded-md font-medium hover:opacity-90 disabled:opacity-50"
          >
            {isDeleting ? 'Deleting...' : 'Confirm'}
          </button>
          <button
            onClick={() => setConfirmDelete(false)}
            className="text-[11px] px-2 py-1 text-muted hover:text-ink rounded-md"
          >
            Cancel
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all shrink-0">
          <button
            data-manage="accounts"
            onClick={onEdit}
            className="text-muted hover:text-ink p-1 rounded"
            title="Edit"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
          <button
            data-manage="accounts"
            onClick={() => setConfirmDelete(true)}
            className="text-muted hover:text-tag-red-text p-1 rounded"
            title="Delete"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
          </button>
        </div>
      )}
    </div>
  )
}

interface OverviewTabProps {
  client: Account
  confirmDelete: boolean
  isDeleting: boolean
  onEdit: () => void
  onDeleteRequest: () => void
  onDeleteCancel: () => void
  onDeleteConfirm: () => void
  onAddContact: () => void
  onEditContact: (contact: AccountContact) => void
}

export function OverviewTab({
  client,
  confirmDelete,
  isDeleting,
  onEdit,
  onDeleteRequest,
  onDeleteCancel,
  onDeleteConfirm,
  onAddContact,
  onEditContact,
}: OverviewTabProps) {
  const contacts = client.contacts || []
  const queryClient = useQueryClient()

  const deleteContactMutation = useDeleteContact(client.id, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts', client.id] })
      toast.success('Contact deleted')
    },
    onError: () => toast.error('Failed to delete contact'),
  })

  const { data: projects = [] } = useAccountProjects<{ id: string; name: string; status: string }>(
    client.id,
  )
  const { data: conversations = [] } = useAccountConversations(client.id)
  const { data: filesData } = useAccountFiles(
    { accountId: client.id, limit: 5 },
    { accountId: client.id, limit: 5 },
  )

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="col-span-1 lg:col-span-2 space-y-6">
        <AccountInfoCard
          account={client}
          confirmDelete={confirmDelete}
          isDeleting={isDeleting}
          onEdit={onEdit}
          onDeleteRequest={onDeleteRequest}
          onDeleteCancel={onDeleteCancel}
          onDeleteConfirm={onDeleteConfirm}
        />

        <HoursSummaryCard accountId={client.id} />

        <div className="bg-white border border-border rounded-xl">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <h3 className="text-xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>
              Contacts
            </h3>
            <button
              data-manage="accounts"
              onClick={onAddContact}
              className="text-xs text-muted hover:text-ink transition-colors flex items-center gap-1"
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
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Add Contact
            </button>
          </div>
          {contacts.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="text-muted text-sm">No contacts yet</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {contacts.map((contact) => (
                <ContactRow
                  key={contact.id}
                  contact={contact}
                  onEdit={() => onEditContact(contact)}
                  onDelete={() => deleteContactMutation.mutate(contact.id)}
                  isDeleting={
                    deleteContactMutation.isPending &&
                    deleteContactMutation.variables === contact.id
                  }
                />
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-border rounded-xl">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <h3 className="text-xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>
              Projects
            </h3>
          </div>
          {projects.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="text-muted text-sm">No projects yet</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {projects.slice(0, 5).map((p) => {
                const pStatus = projectStatusBadge[p.status] || projectStatusBadge.PENDING
                return (
                  <Link
                    key={p.id}
                    to={`/projects/${p.id}`}
                    className="px-5 py-3 flex items-center justify-between hover:bg-warm transition-colors no-underline text-ink"
                  >
                    <span className="text-sm font-medium">{p.name}</span>
                    {p.status && (
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${pStatus.bg} ${pStatus.text}`}
                      >
                        {pStatus.label}
                      </span>
                    )}
                  </Link>
                )
              })}
            </div>
          )}
        </div>

        <div className="bg-white border border-border rounded-xl">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <h3 className="text-xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>
              Conversations
            </h3>
          </div>
          {conversations.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="text-muted text-sm">No conversations yet</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {conversations.slice(0, 5).map((conv) => {
                const ps = platformStyle[conv.platform as keyof typeof platformStyle]
                return (
                  <Link
                    key={conv.id}
                    to={`/accounts/workspace/${client.id}?tab=conv:${conv.id}`}
                    className="px-5 py-3 flex items-center justify-between hover:bg-warm transition-colors no-underline text-ink"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {ps && (
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0 ${ps.bg} ${ps.text}`}
                        >
                          {ps.label}
                        </span>
                      )}
                      <span className="text-sm text-muted truncate">
                        {conv.lastMessage?.content
                          ? conv.lastMessage.content.replace(/\n/g, ' ')
                          : 'No messages'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-2">
                      <span className="text-[10px] bg-ink/10 text-ink/70 px-1.5 py-0.5 rounded-full font-medium">
                        {conv.messageCount}
                      </span>
                      {conv.lastMessage && (
                        <span className="text-[11px] text-muted">
                          {relativeTimestamp(conv.lastMessage.sentAt)}
                        </span>
                      )}
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </div>

        <div className="bg-white border border-border rounded-xl">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <h3 className="text-xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>
              Recent Files
            </h3>
          </div>
          {!filesData?.data || filesData.data.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="text-muted text-sm">No files yet</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filesData.data.map((file) => (
                <div key={file.id} className="px-5 py-3 flex items-center gap-3">
                  <span className="text-sm font-medium truncate flex-1">{file.fileName}</span>
                  <span className="text-[11px] text-muted shrink-0">
                    {new Date(file.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <AccountSidebar account={client} />
    </div>
  )
}
