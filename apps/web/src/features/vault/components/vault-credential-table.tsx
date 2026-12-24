import { useState } from 'react'
import { toast } from 'sonner'
import type { CredentialInfo, VaultEnvironmentInfo } from '@agencyos/types'
import { VaultEnvironmentTag } from './vault-environment-tag'
import { buildDotEnv } from '../lib/dotenv'

const typeBadgeColors: Record<string, string> = {
  API_KEY: 'bg-purple-50 text-purple-700',
  LOGIN: 'bg-blue-50 text-blue-700',
  URL: 'bg-green-50 text-green-700',
  DATABASE: 'bg-orange-50 text-orange-700',
  SSH_KEY: 'bg-red-50 text-red-700',
  ENV_VAR: 'bg-teal-50 text-teal-700',
  OTHER: 'bg-gray-100 text-gray-600',
}

function maskValue(val: string | null | undefined): string {
  if (!val) return '••••••'
  if (val.length <= 6) return '••••••'
  return val.slice(0, 3) + '•••' + val.slice(-3)
}

function formatDate(dateStr: string | null | undefined) {
  if (!dateStr) return null
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

interface VaultCredentialTableProps {
  credentials: CredentialInfo[]
  envById: Map<string, VaultEnvironmentInfo>
  onEdit: (cred: CredentialInfo) => void
  onDelete: (id: string) => void
  onContextMenu: (cred: CredentialInfo, position: { x: number; y: number }) => void
  onManageAccess: (cred: CredentialInfo) => void
  deletingId: string | null
}

export function VaultCredentialTable({
  credentials,
  envById,
  onEdit,
  onDelete,
  onContextMenu,
  onManageAccess,
  deletingId,
}: VaultCredentialTableProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  function handleCopy(credId: string, fieldKey: string, value: string | null) {
    if (!value) return
    navigator.clipboard.writeText(value)
    setCopiedField(`${credId}-${fieldKey}`)
    setTimeout(() => setCopiedField(null), 1500)
  }

  function handleCopyDotEnv(cred: CredentialInfo) {
    const text = buildDotEnv(cred.value)
    if (!text) return
    navigator.clipboard.writeText(text)
    setCopiedField(`${cred.id}-__env__`)
    setTimeout(() => setCopiedField(null), 1500)
    const n = Object.keys(cred.value).length
    toast.success(`Copied ${n} variable${n === 1 ? '' : 's'} as .env`)
  }

  return (
    <div className="bg-white border border-border rounded-xl overflow-hidden">
      <div className="grid grid-cols-12 gap-3 px-5 py-3 border-b border-border text-[11px] text-muted uppercase tracking-wider font-medium bg-warm/40">
        <div className="col-span-3">Label</div>
        <div className="col-span-2">Environment</div>
        <div className="col-span-2">Type</div>
        <div className="col-span-3">Value</div>
        <div className="col-span-2 text-right">Created</div>
      </div>
      <div className="divide-y divide-border">
        {credentials.map((cred) => {
          const env = cred.environmentId ? envById.get(cred.environmentId) : undefined
          const canEdit = cred.canEdit ?? false
          const canManage = cred.canManage ?? false
          const shareCount = cred.shares?.length ?? 0
          const valueEntries = Object.entries(cred.value).filter(([, v]) => v)
          const isDeleting = deletingId === cred.id
          return (
            <div
              key={cred.id}
              onContextMenu={(e) => {
                e.preventDefault()
                onContextMenu(cred, { x: e.clientX, y: e.clientY })
              }}
              className="grid grid-cols-12 gap-3 px-5 py-3.5 items-start group hover:bg-warm/50 transition-colors"
            >
              <div className="col-span-3 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-medium text-ink truncate">{cred.label}</p>
                  {cred.restricted && (
                    <span title="Restricted — hidden from environment access" className="shrink-0">
                      <svg
                        width="11"
                        height="11"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="text-amber-600"
                      >
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    </span>
                  )}
                  {shareCount > 0 && (
                    <span
                      title={`Shared with ${shareCount} ${shareCount === 1 ? 'person' : 'people'}`}
                      className="shrink-0 text-[10px] text-muted flex items-center gap-0.5"
                    >
                      <svg
                        width="11"
                        height="11"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                      </svg>
                      {shareCount}
                    </span>
                  )}
                </div>
                {cred.createdBy && (
                  <p className="text-[11px] text-muted mt-0.5">
                    by {cred.createdBy.firstName} {cred.createdBy.lastName}
                  </p>
                )}
              </div>
              <div className="col-span-2">
                {env ? (
                  <VaultEnvironmentTag name={env.name} kind={env.kind} />
                ) : (
                  <span className="text-xs text-muted italic">—</span>
                )}
              </div>
              <div className="col-span-2">
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${typeBadgeColors[cred.type] || typeBadgeColors.OTHER}`}
                >
                  {cred.type.replace(/_/g, ' ')}
                </span>
              </div>
              <div className="col-span-3 space-y-1 min-w-0">
                {cred.type === 'ENV_VAR' ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted">
                      {Object.keys(cred.value).length} variable
                      {Object.keys(cred.value).length === 1 ? '' : 's'}
                    </span>
                    <button
                      onClick={() => handleCopyDotEnv(cred)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded border border-border text-ink hover:bg-warm transition-colors"
                      title="Copy all as .env"
                    >
                      {copiedField === `${cred.id}-__env__` ? (
                        <svg
                          width="11"
                          height="11"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="text-green-600"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      ) : (
                        <svg
                          width="11"
                          height="11"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                        </svg>
                      )}
                      {copiedField === `${cred.id}-__env__` ? 'Copied' : 'Copy .env'}
                    </button>
                  </div>
                ) : (
                  <>
                    {valueEntries.map(([key, val]) => (
                      <div key={key} className="flex items-center gap-1.5">
                        <span className="text-[10px] text-muted uppercase w-14 shrink-0 truncate">
                          {key}
                        </span>
                        <span className="text-xs text-ink font-mono truncate">
                          {maskValue(val)}
                        </span>
                        <button
                          onClick={() => handleCopy(cred.id, key, val)}
                          className="text-muted hover:text-ink p-0.5 transition-colors shrink-0"
                          title="Copy"
                        >
                          {copiedField === `${cred.id}-${key}` ? (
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
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          ) : (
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
                              <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                            </svg>
                          )}
                        </button>
                      </div>
                    ))}
                    {valueEntries.length === 0 && (
                      <span className="text-xs text-muted italic">No values</span>
                    )}
                  </>
                )}
              </div>
              <div className="col-span-2 flex items-start justify-end gap-1">
                <span className="text-xs text-muted mr-auto">{formatDate(cred.createdAt)}</span>
                {canEdit &&
                  (confirmDeleteId === cred.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onDelete(cred.id)}
                        disabled={isDeleting}
                        className="text-[11px] px-2 py-1 bg-tag-red text-tag-red-text font-medium rounded hover:opacity-90 transition-colors disabled:opacity-50"
                      >
                        {isDeleting ? '...' : 'Confirm'}
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-[11px] px-2 py-1 text-muted hover:text-ink transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-all">
                      {canManage && (
                        <button
                          onClick={() => onManageAccess(cred)}
                          className="text-muted hover:text-ink p-1 transition-colors"
                          title="Manage access"
                        >
                          <svg
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <circle cx="18" cy="5" r="3" />
                            <circle cx="6" cy="12" r="3" />
                            <circle cx="18" cy="19" r="3" />
                            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                          </svg>
                        </button>
                      )}
                      <button
                        data-manage="projects"
                        onClick={() => onEdit(cred)}
                        className="text-muted hover:text-ink p-1 transition-colors"
                        title="Edit"
                      >
                        <svg
                          width="13"
                          height="13"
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
                        data-manage="projects"
                        onClick={() => setConfirmDeleteId(cred.id)}
                        className="text-muted hover:text-tag-red-text p-1 transition-colors"
                        title="Delete"
                      >
                        <svg
                          width="13"
                          height="13"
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
                  ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
