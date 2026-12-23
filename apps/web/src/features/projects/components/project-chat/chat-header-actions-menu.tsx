import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { HuddleStartButton } from '@/features/calls'
import { Bookmark, Menu, Search, Settings, Users } from 'lucide-react'
import type { ChatHeaderMembersAction, ChatHeaderSettingsAction } from './chat-header'

interface ChatHeaderActionsMenuProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  triggerRef: RefObject<HTMLButtonElement | null>
  conversationId?: string
  searchEnabled: boolean
  showPinned: boolean
  chatActive: boolean
  showSearch: boolean
  membersAction?: ChatHeaderMembersAction
  settingsAction?: ChatHeaderSettingsAction
  onTogglePinned: () => void
  onToggleSearch: () => void
}

const itemClass =
  'flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm text-ink hover:bg-warm'

export function ChatHeaderActionsMenu({
  open,
  onOpenChange,
  triggerRef,
  conversationId,
  searchEnabled,
  showPinned,
  chatActive,
  showSearch,
  membersAction,
  settingsAction,
  onTogglePinned,
  onToggleSearch,
}: ChatHeaderActionsMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onOpenChange(false)
    }
    function handlePointerDown(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) onOpenChange(false)
    }
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handlePointerDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [open, onOpenChange])

  function run(action: () => void) {
    onOpenChange(false)
    action()
  }

  return (
    <div ref={menuRef} className="relative flex lg:hidden">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-label="Chat actions"
        aria-expanded={open}
        aria-haspopup="menu"
        title="Chat actions"
        className="rounded-md p-1.5 text-muted hover:bg-warm hover:text-ink"
      >
        <Menu className="h-5 w-5" />
      </button>
      {open && (
        <div
          className="absolute right-0 top-full z-30 mt-2 w-56 rounded-lg border border-border bg-white p-1 shadow-lg"
          role="menu"
        >
          {conversationId && (
            <div className="px-1 py-1" onClick={() => onOpenChange(false)}>
              <HuddleStartButton conversationId={conversationId} />
            </div>
          )}
          {chatActive && (
            <button
              type="button"
              role="menuitem"
              onClick={() => run(onTogglePinned)}
              className={itemClass}
            >
              <Bookmark className="h-4 w-4" />
              <span>{showPinned ? 'Hide pinned messages' : 'Pinned messages'}</span>
            </button>
          )}
          {searchEnabled && chatActive && (
            <button
              type="button"
              role="menuitem"
              onClick={() => run(onToggleSearch)}
              className={itemClass}
            >
              <Search className="h-4 w-4" />
              <span>{showSearch ? 'Close search' : 'Search messages'}</span>
            </button>
          )}
          {membersAction && (
            <button
              type="button"
              role="menuitem"
              onClick={() => run(membersAction.onOpen)}
              className={itemClass}
            >
              <Users className="h-4 w-4" />
              <span>View members</span>
            </button>
          )}
          {settingsAction && (
            <button
              type="button"
              role="menuitem"
              onClick={() => run(settingsAction.onOpen)}
              className={itemClass}
            >
              <Settings className="h-4 w-4" />
              <span>Channel settings</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}
