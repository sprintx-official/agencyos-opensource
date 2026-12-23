import { VaultView } from '@/features/vault/components/vault-view'

export function ProjectVaultTab({
  projectId,
  accountId,
}: {
  projectId: string
  accountId: string
}) {
  return <VaultView scope={{ accountId, projectId }} />
}
