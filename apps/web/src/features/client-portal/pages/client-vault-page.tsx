import { useState } from 'react'
import { useAuthStore } from '@/shared/lib/auth'
import { ProjectFilter } from '../components/project-filter'
import { VaultView } from '@/features/vault/components/vault-view'

export function ClientVaultPage() {
  const accountId = useAuthStore((s) => (s.user?.role === 'CLIENT' ? s.user.accountId : null))
  const [projectId, setProjectId] = useState<string | null>(null)

  if (!accountId) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <p className="text-sm text-muted">Vault unavailable — please log in again.</p>
      </div>
    )
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex justify-end mb-4">
        <ProjectFilter value={projectId} onChange={setProjectId} />
      </div>
      <VaultView scope={{ accountId, projectId }} />
    </div>
  )
}
