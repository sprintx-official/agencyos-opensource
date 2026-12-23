import { getAvatarColor, getInitials } from '@/shared/lib/utils'
import type { ImportState } from '../types'

function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg className={`animate-spin text-muted ${className}`} viewBox="0 0 24 24">
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
        fill="none"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  )
}

export function ContextBar({ state }: { state: ImportState }) {
  if (state.appendMode) {
    const label = state.appendAccountName ?? state.accountHandle ?? 'conversation'
    return (
      <div className="bg-white border border-border rounded-xl px-5 py-4">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <div
              className={`w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-semibold shrink-0 ${getAvatarColor(label)}`}
            >
              {getInitials(label)}
            </div>
            <span className="text-sm text-muted">Importing into</span>
            <span className="text-sm font-medium text-ink">{label}</span>
          </div>
          {state.appendPlatform && (
            <>
              <div className="w-px h-5 bg-border" />
              <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-warm text-ink/80">
                {state.appendPlatform}
              </span>
            </>
          )}
          {state.accountHandle && state.appendAccountName && (
            <>
              <div className="w-px h-5 bg-border" />
              <span className="text-sm text-muted">@{state.accountHandle}</span>
            </>
          )}
        </div>
      </div>
    )
  }

  if (state.platform === 'WHATSAPP') {
    const count = new Set(state.messages.map((m) => m.senderName)).size
    return (
      <div className="bg-white border border-border rounded-xl px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-warm text-ink/80">
            WhatsApp
          </span>
          <span className="text-sm text-muted">
            {state.messages.length
              ? `${state.messages.length} messages · ${count} participant${count !== 1 ? 's' : ''}`
              : 'Paste your exported WhatsApp chat'}
          </span>
        </div>
      </div>
    )
  }

  if (state.detecting) {
    return (
      <div className="bg-white border border-border rounded-xl px-5 py-4">
        <div className="flex items-center gap-3 text-muted">
          <Spinner className="h-4 w-4" />
          <span className="text-sm">Detecting...</span>
        </div>
      </div>
    )
  }

  if (!state.detectResult) {
    return (
      <div className="bg-white border border-border rounded-xl px-5 py-4">
        <p className="text-sm text-muted">Paste chat to detect</p>
      </div>
    )
  }

  const dr = state.detectResult
  return (
    <div className="bg-white border border-border rounded-xl px-5 py-4">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <div
            className={`w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-semibold shrink-0 ${getAvatarColor(state.accountHandle)}`}
          >
            {getInitials(state.accountHandle)}
          </div>
          <span className="text-sm font-medium text-ink">@{state.accountHandle}</span>
          {dr.isNew ? (
            <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-green-50 text-green-700">
              New
            </span>
          ) : (
            <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-blue-50 text-blue-700">
              Known
            </span>
          )}
        </div>
        <div className="w-px h-5 bg-border" />
        {dr.account ? (
          <span className="text-sm text-ink/80">{dr.account.name}</span>
        ) : (
          <span className="text-sm text-muted">No account linked</span>
        )}
        {dr.conversation && (
          <>
            <div className="w-px h-5 bg-border" />
            <span className="text-sm text-muted">
              {dr.conversation.messageCount} messages in conversation
            </span>
          </>
        )}
        {dr.proTier && (
          <>
            <div className="w-px h-5 bg-border" />
            <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-purple-50 text-purple-700">
              {dr.proTier}
            </span>
          </>
        )}
      </div>
    </div>
  )
}
