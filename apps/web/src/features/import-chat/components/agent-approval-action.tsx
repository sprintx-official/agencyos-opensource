import { BD_ROLES } from '@agencyos/types'
import { Check, LoaderCircle } from 'lucide-react'
import { useAuthStore } from '@/shared/lib/auth'
import { useHideFinance } from '@/shared/components/money'
import { useApproveAgentMessage } from '../hooks/use-approve-agent-message'

export function AgentApprovalAction({
  messageId,
  content,
  variant = 'icon',
}: {
  messageId: string
  content?: string
  variant?: 'icon' | 'menu'
}) {
  const role = useAuthStore((state) => state.user?.role)
  const hidden = useHideFinance()
  const { approve, saving, approved } = useApproveAgentMessage(messageId, content)
  if (!role || !['OWNER', ...BD_ROLES].includes(role)) return null
  const label = hidden
    ? 'Show financial details to approve'
    : approved
      ? 'Agent access approved'
      : 'Approve for agents'
  const Icon = saving ? LoaderCircle : Check
  return (
    <button
      type="button"
      aria-label={label}
      title={`${label}. Existing hidden passages stay hidden.`}
      disabled={hidden || saving || approved}
      onClick={() => void approve()}
      className={
        variant === 'menu'
          ? 'w-full text-left px-3 py-1.5 text-xs text-ink hover:bg-warm flex items-center gap-2 disabled:opacity-50'
          : `rounded-lg border border-border bg-white p-1.5 shadow-sm hover:bg-warm disabled:opacity-60 ${approved ? 'text-green-700' : 'text-muted hover:text-ink'}`
      }
    >
      <Icon className={`size-4 ${saving ? 'animate-spin' : ''}`} aria-hidden="true" />
      {variant === 'menu' && (saving ? 'Approving…' : label)}
    </button>
  )
}
