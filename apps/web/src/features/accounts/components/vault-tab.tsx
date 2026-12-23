import { VaultView } from '@/features/vault/components/vault-view'

export function VaultTab({ accountId }: { accountId: string }) {
  return <VaultView scope={{ accountId, projectId: null }} />
}
