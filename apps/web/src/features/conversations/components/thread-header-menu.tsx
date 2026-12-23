import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MoreHorizontal, Plus, RefreshCw, ShieldCheck, type LucideIcon } from 'lucide-react'
import { BD_ROLES } from '@agencyos/types'
import { useAuthStore } from '@/shared/lib/auth'
import { useClickOutside } from '@/shared/hooks/use-click-outside'
import { BulkAgentReview } from '@/features/import-chat/components/bulk-agent-review'
import { useImportChatStore } from '@/features/import-chat/import-chat-store'
import type { ConversationInfo } from '../types'

interface MenuAction {
  label: string
  icon: LucideIcon
  onSelect: () => void
}

function useThreadActions(conv: ConversationInfo, onReview: () => void): MenuAction[] {
  const user = useAuthStore((s) => s.user)
  const canReview = !!user && ['OWNER', ...BD_ROLES].includes(user.role)
  const isImported = conv.type === 'IMPORTED'
  const open = useImportChatStore.getState().open
  const actions: MenuAction[] = [
    {
      label: 'Reparse',
      icon: RefreshCw,
      onSelect: () => open({ conversationId: conv.id, mode: 'reparse' }),
    },
  ]
  if (isImported) {
    actions.push({
      label: 'Import more',
      icon: Plus,
      onSelect: () => open({ conversationId: conv.id, mode: 'append' }),
    })
  }
  if (isImported && canReview) {
    actions.push({ label: 'Review agent access', icon: ShieldCheck, onSelect: onReview })
  }
  return actions
}

function MenuList({ actions, onDone }: { actions: MenuAction[]; onDone: () => void }) {
  return (
    <>
      {actions.map(({ label, icon: Icon, onSelect }) => (
        <button
          key={label}
          type="button"
          role="menuitem"
          onClick={() => {
            onSelect()
            onDone()
          }}
          className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-ink transition-colors hover:bg-warm"
        >
          <Icon className="size-3.5" />
          {label}
        </button>
      ))}
    </>
  )
}

const MENU_CLASS = 'z-50 min-w-44 rounded-xl border border-border bg-white p-1.5 shadow-xl'

export function ThreadHeaderMenu({
  conv,
  enabled,
  children,
}: {
  conv: ConversationInfo
  enabled: boolean
  children: (menuButton: ReactNode) => ReactNode
}) {
  const user = useAuthStore((s) => s.user)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [buttonOpen, setButtonOpen] = useState(false)
  const [contextAt, setContextAt] = useState<{ x: number; y: number } | null>(null)
  const buttonRef = useRef<HTMLDivElement>(null)
  const contextRef = useRef<HTMLDivElement>(null)
  const actions = useThreadActions(conv, () => setReviewOpen(true))
  useClickOutside(buttonRef, () => setButtonOpen(false))
  useClickOutside(contextRef, () => setContextAt(null))

  useEffect(() => {
    if (!contextAt) return
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setContextAt(null)
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [contextAt])

  const menuButton = (
    <div ref={buttonRef} className="relative">
      <button
        type="button"
        aria-label="More conversation actions"
        aria-haspopup="menu"
        aria-expanded={buttonOpen}
        onClick={() => setButtonOpen((v) => !v)}
        className="grid size-8 cursor-pointer place-items-center rounded-lg border border-border text-muted transition-colors hover:bg-warm hover:text-ink"
      >
        <MoreHorizontal className="size-4" />
      </button>
      {buttonOpen && (
        <div role="menu" className={`absolute right-0 top-full mt-1.5 ${MENU_CLASS}`}>
          <MenuList actions={actions} onDone={() => setButtonOpen(false)} />
        </div>
      )}
    </div>
  )

  return (
    <div
      onContextMenu={(e) => {
        if (!enabled) return
        e.preventDefault()
        setContextAt({ x: e.clientX, y: e.clientY })
      }}
    >
      {children(menuButton)}
      {contextAt && (
        <div
          ref={contextRef}
          role="menu"
          style={{ position: 'fixed', left: contextAt.x, top: contextAt.y }}
          className={MENU_CLASS}
        >
          <MenuList actions={actions} onDone={() => setContextAt(null)} />
        </div>
      )}
      {reviewOpen && user && (
        <BulkAgentReview
          conversationId={conv.id}
          userId={user.id}
          onClose={() => setReviewOpen(false)}
        />
      )}
    </div>
  )
}
