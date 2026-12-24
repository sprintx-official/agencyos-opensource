import { useRef, useState } from 'react'
import { Copy, Check, Plus, Star, Ellipsis, Share2 } from 'lucide-react'
import { Popover } from '@/shared/components/popover'
import type {
  DocumentCollaborator,
  DocumentCollaborationStatus,
} from '../collaboration/document-collaboration-types'
import { DocumentCollaborationPresence } from '../collaboration/document-collaboration-presence'
import { DocMenu, docMenuItemClass } from './doc-menu'

interface DocEditorActionsProps {
  docId: string
  isPinned: boolean
  canEdit: boolean
  copied: boolean
  collaborationStatus: DocumentCollaborationStatus
  collaborators: DocumentCollaborator[]
  sharePopover?: React.ReactNode
  onCopy: () => void
  onPin: (docId: string, isPinned: boolean) => void
  onShareClick?: () => void
  onAddSubPage?: () => void
}

export function DocEditorActions({
  docId,
  isPinned,
  canEdit,
  copied,
  collaborationStatus,
  collaborators,
  sharePopover,
  onCopy,
  onPin,
  onShareClick,
  onAddSubPage,
}: DocEditorActionsProps) {
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  const close = () => {
    setOpen(false)
    anchor.current?.focus()
  }
  return (
    <div className="flex shrink-0 items-center gap-1">
      {collaborationStatus === 'error' && (
        <span className="text-[10px] text-amber-700">Live editing unavailable</span>
      )}
      <DocumentCollaborationPresence status={collaborationStatus} collaborators={collaborators} />
      {canEdit && onAddSubPage && (
        <button
          data-manage="docs"
          type="button"
          aria-label="Add sub-page"
          title="Add sub-page"
          onClick={onAddSubPage}
          className="flex size-7 cursor-pointer items-center justify-center rounded-md text-muted transition-colors hover:bg-warm hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/30"
        >
          <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}
      {onShareClick && (
        <div className="relative">
          <button
            data-manage="docs"
            type="button"
            aria-label="Share"
            title="Share"
            onClick={onShareClick}
            className="flex size-7 cursor-pointer items-center justify-center rounded-md text-muted transition-colors hover:bg-warm hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/30"
          >
            <Share2 size={14} strokeWidth={1.75} aria-hidden="true" />
          </button>
          {sharePopover}
        </div>
      )}
      <button
        ref={anchor}
        type="button"
        aria-label="More document actions"
        aria-haspopup="menu"
        aria-expanded={open}
        title="More document actions"
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setOpen(true)
          }
        }}
        className="flex size-7 cursor-pointer items-center justify-center rounded-md text-muted transition-colors hover:bg-warm hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/30"
      >
        <Ellipsis size={14} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {open && (
        <Popover anchorRef={anchor} open={open} onClose={() => setOpen(false)} align="end">
          {open && (
            <DocMenu label="Document actions" onClose={close}>
              <button
                type="button"
                role="menuitem"
                className={docMenuItemClass}
                onClick={() => {
                  close()
                  onCopy()
                }}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied!' : 'Copy text'}
              </button>
              {canEdit && (
                <button
                  data-manage="docs"
                  type="button"
                  role="menuitem"
                  className={docMenuItemClass}
                  onClick={() => {
                    close()
                    onPin(docId, !isPinned)
                  }}
                >
                  <Star
                    size={14}
                    className="text-yellow-500"
                    fill={isPinned ? 'currentColor' : 'none'}
                  />
                  {isPinned ? 'Unpin' : 'Pin'}
                </button>
              )}
            </DocMenu>
          )}
        </Popover>
      )}
    </div>
  )
}
