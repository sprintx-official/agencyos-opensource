import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import type { CredentialInfo, VaultEnvironmentInfo } from '@agencyos/types'
import {
  useDeleteEnvironment,
  useVaultEnvironments,
  type VaultScope,
} from '../hooks/use-vault-environments'
import { useDeleteCredential, useScopeCredentials } from '../hooks/use-vault-credentials'
import { buildDotEnvFromCredentials } from '../lib/dotenv'
import { VaultEnvironmentTag } from './vault-environment-tag'
import { VaultCredentialTable } from './vault-credential-table'
import { VaultCredentialDialog } from './vault-credential-dialog'
import { VaultEnvFormDialog } from './vault-env-form-dialog'
import { VaultShareDialog } from './vault-share-dialog'
import { VaultEnvironmentContextMenu } from './vault-environment-context-menu'
import { VaultCredentialContextMenu } from './vault-credential-context-menu'
import { VaultCredentialShareDialog } from './vault-credential-share-dialog'

interface VaultViewProps {
  scope: VaultScope
}

type CredDialogState = { mode: 'add' } | { mode: 'edit'; credential: CredentialInfo } | null

export function VaultView({ scope }: VaultViewProps) {
  const { data: environments = [], isLoading: envsLoading } = useVaultEnvironments(scope)
  const { data: credentials = [], isLoading: credsLoading } = useScopeCredentials(scope)
  const deleteCredential = useDeleteCredential(scope)
  const deleteEnvironment = useDeleteEnvironment(scope)

  const [activeFilter, setActiveFilter] = useState<string | null>(null)
  const [credDialog, setCredDialog] = useState<CredDialogState>(null)
  const [editingEnv, setEditingEnv] = useState<VaultEnvironmentInfo | null>(null)
  const [sharingEnv, setSharingEnv] = useState<VaultEnvironmentInfo | null>(null)
  const [sharingCredentialId, setSharingCredentialId] = useState<string | null>(null)
  const [contextMenu, setContextMenu] = useState<{
    env: VaultEnvironmentInfo
    position: { x: number; y: number }
  } | null>(null)
  const [credContextMenu, setCredContextMenu] = useState<{
    credential: CredentialInfo
    position: { x: number; y: number }
  } | null>(null)

  const envById = useMemo(() => new Map(environments.map((e) => [e.id, e])), [environments])

  const visibleCredentials = useMemo(() => {
    const inScope = credentials.filter((c) => c.environmentId && envById.has(c.environmentId))
    if (!activeFilter) return inScope
    return inScope.filter((c) => c.environmentId === activeFilter)
  }, [credentials, envById, activeFilter])

  const countByEnv = useMemo(() => {
    const map = new Map<string, number>()
    for (const c of credentials) {
      if (c.environmentId && envById.has(c.environmentId)) {
        map.set(c.environmentId, (map.get(c.environmentId) ?? 0) + 1)
      }
    }
    return map
  }, [credentials, envById])

  if (envsLoading || credsLoading) {
    return (
      <div className="flex items-center justify-center h-32">
        <div className="w-6 h-6 border-2 border-border border-t-ink rounded-full animate-spin" />
      </div>
    )
  }

  const sharedEnv = sharingEnv ? (envById.get(sharingEnv.id) ?? sharingEnv) : null
  const sharedCredential = sharingCredentialId
    ? (credentials.find((c) => c.id === sharingCredentialId) ?? null)
    : null

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>
          Vault
        </h3>
        <button
          data-manage="projects"
          onClick={() => setCredDialog({ mode: 'add' })}
          className="flex items-center gap-2 px-4 py-2 bg-ink text-surface text-sm font-medium rounded-lg hover:bg-accent transition-colors"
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
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Add credential
        </button>
      </div>

      {environments.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <button
            type="button"
            onClick={() => setActiveFilter(null)}
            className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
              activeFilter === null
                ? 'bg-ink text-surface'
                : 'bg-gray-100 text-gray-600 hover:brightness-95'
            }`}
          >
            All {credentials.filter((c) => c.environmentId && envById.has(c.environmentId)).length}
          </button>
          {environments.map((env) => (
            <VaultEnvironmentTag
              key={env.id}
              name={env.name}
              kind={env.kind}
              count={countByEnv.get(env.id) ?? 0}
              active={activeFilter === env.id}
              onClick={() => setActiveFilter((cur) => (cur === env.id ? null : env.id))}
              onContextMenu={(e) => {
                e.preventDefault()
                setContextMenu({ env, position: { x: e.clientX, y: e.clientY } })
              }}
            />
          ))}
          <span className="text-[11px] text-muted ml-1">Right-click a tag to share or edit</span>
        </div>
      )}

      {visibleCredentials.length === 0 ? (
        <div className="bg-white border border-border rounded-xl p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-warm flex items-center justify-center mx-auto mb-3">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-muted"
            >
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <p className="text-muted text-sm">
            {activeFilter ? 'No credentials in this environment' : 'No credentials stored yet'}
          </p>
          <p className="text-muted text-xs mt-1">
            Add a credential and tag it with an environment like Production or Staging.
          </p>
        </div>
      ) : (
        <VaultCredentialTable
          credentials={visibleCredentials}
          envById={envById}
          onEdit={(credential) => setCredDialog({ mode: 'edit', credential })}
          onDelete={(id) => deleteCredential.mutate(id)}
          onManageAccess={(credential) => setSharingCredentialId(credential.id)}
          onContextMenu={(credential, position) => setCredContextMenu({ credential, position })}
          deletingId={deleteCredential.variables ?? null}
        />
      )}

      {credDialog && (
        <VaultCredentialDialog
          scope={scope}
          environments={environments}
          credential={credDialog.mode === 'edit' ? credDialog.credential : null}
          defaultEnvironmentId={credDialog.mode === 'add' ? activeFilter : undefined}
          onClose={() => setCredDialog(null)}
        />
      )}

      {editingEnv && (
        <VaultEnvFormDialog scope={scope} env={editingEnv} onClose={() => setEditingEnv(null)} />
      )}

      {sharedEnv && (
        <VaultShareDialog scope={scope} env={sharedEnv} onClose={() => setSharingEnv(null)} />
      )}

      {sharedCredential && (
        <VaultCredentialShareDialog
          scope={scope}
          credential={sharedCredential}
          onClose={() => setSharingCredentialId(null)}
        />
      )}

      {credContextMenu && (
        <VaultCredentialContextMenu
          credential={credContextMenu.credential}
          position={credContextMenu.position}
          onClose={() => setCredContextMenu(null)}
          onManageAccess={() => setSharingCredentialId(credContextMenu.credential.id)}
          onEdit={() => setCredDialog({ mode: 'edit', credential: credContextMenu.credential })}
          onDelete={() => deleteCredential.mutate(credContextMenu.credential.id)}
        />
      )}

      {contextMenu &&
        (() => {
          const envVarCreds = credentials.filter(
            (c) => c.environmentId === contextMenu.env.id && c.type === 'ENV_VAR',
          )
          const envVarCount = envVarCreds.reduce((sum, c) => sum + Object.keys(c.value).length, 0)
          return (
            <VaultEnvironmentContextMenu
              env={contextMenu.env}
              position={contextMenu.position}
              envVarCount={envVarCount}
              onClose={() => setContextMenu(null)}
              onCopyEnv={() => {
                const text = buildDotEnvFromCredentials(envVarCreds)
                if (!text) return
                navigator.clipboard.writeText(text)
                toast.success(
                  `Copied ${envVarCount} variable${envVarCount === 1 ? '' : 's'} as .env`,
                )
              }}
              onShare={() => setSharingEnv(contextMenu.env)}
              onRename={() => setEditingEnv(contextMenu.env)}
              onDelete={() => {
                deleteEnvironment.mutate(contextMenu.env.id)
                if (activeFilter === contextMenu.env.id) setActiveFilter(null)
              }}
            />
          )
        })()}
    </div>
  )
}
