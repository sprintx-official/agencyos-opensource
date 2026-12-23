import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Download, ExternalLink, Maximize2, MoreHorizontal } from 'lucide-react'
import { Popover } from './popover'
import { cn } from '@/shared/lib/utils'

export function AttachmentCard({
  title,
  children,
  variant = 'file',
  onDownload,
  onPreview,
  onOpen,
}: {
  title: string
  children: ReactNode
  variant?: 'file' | 'media'
  onDownload?: () => void
  onPreview?: () => void
  onOpen?: () => void
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)
  const actions = [
    onPreview && { label: 'Preview', icon: Maximize2, run: onPreview },
    onDownload && { label: 'Download', icon: Download, run: onDownload },
    onOpen && { label: 'Open in new tab', icon: ExternalLink, run: onOpen },
  ].filter((action): action is NonNullable<typeof action> => !!action)
  const openMenu = () => {
    previousFocus.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : trigger.current
    setMenuOpen(true)
  }
  const closeMenu = (restoreFocus = true) => {
    setMenuOpen(false)
    if (restoreFocus)
      (previousFocus.current?.isConnected ? previousFocus.current : trigger.current)?.focus({
        preventScroll: true,
      })
  }
  useLayoutEffect(() => {
    if (menuOpen) menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
  }, [menuOpen])
  const handleMenuKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      closeMenu()
    } else if (event.key === 'Tab') closeMenu(false)
    else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault()
      event.stopPropagation()
      const items = [...menu.current!.querySelectorAll<HTMLElement>('[role="menuitem"]')]
      const index = items.indexOf(document.activeElement as HTMLElement)
      const next =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? items.length - 1
            : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
      items[next]?.focus()
    }
  }
  const buttonStyle =
    'flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted transition-colors hover:bg-teal-100 hover:text-teal-700 focus-visible:outline-2 focus-visible:outline-teal-500'

  return (
    <div
      data-attachment-card
      data-menu-open={menuOpen || undefined}
      className={cn(
        'group/attachment relative max-w-full rounded-xl transition-[background-color,border-color,box-shadow] duration-150',
        variant === 'file'
          ? 'flex min-w-0 items-center border border-border bg-white hover:border-teal-400 hover:bg-teal-50 hover:shadow-[0_3px_14px_rgba(20,184,166,0.16)] focus-within:border-teal-400 focus-within:bg-teal-50 focus-within:shadow-[0_3px_14px_rgba(20,184,166,0.16)]'
          : 'w-fit hover:ring-2 hover:ring-teal-400 hover:shadow-[0_3px_14px_rgba(20,184,166,0.2)] focus-within:ring-2 focus-within:ring-teal-400 focus-within:shadow-[0_3px_14px_rgba(20,184,166,0.2)]',
      )}
      onClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => {
        if (!actions.length) return
        event.preventDefault()
        event.stopPropagation()
        openMenu()
      }}
      onKeyDown={(event) => {
        if (
          actions.length &&
          (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))
        ) {
          event.preventDefault()
          event.stopPropagation()
          openMenu()
        }
      }}
    >
      {children}
      {actions.length > 0 && (
        <div
          className={cn(
            'flex items-center gap-0.5 opacity-0 transition-opacity group-hover/attachment:opacity-100 group-focus-within/attachment:opacity-100 group-data-[menu-open]/attachment:opacity-100 [@media(hover:none)]:opacity-100',
            variant === 'media'
              ? 'pointer-events-none absolute right-2 top-2 z-20 rounded-lg border border-border bg-white/95 p-1 shadow-md group-hover/attachment:pointer-events-auto group-focus-within/attachment:pointer-events-auto group-data-[menu-open]/attachment:pointer-events-auto [@media(hover:none)]:pointer-events-auto'
              : 'mr-1 shrink-0',
          )}
        >
          {variant === 'media' && onPreview && (
            <button
              type="button"
              aria-label={`Preview ${title}`}
              title="Preview"
              className={buttonStyle}
              onClick={onPreview}
            >
              <Maximize2 aria-hidden className="size-4" />
            </button>
          )}
          {onDownload && (
            <button
              type="button"
              aria-label="Download file"
              title="Download"
              className={buttonStyle}
              onClick={onDownload}
            >
              <Download aria-hidden className="size-4" />
            </button>
          )}
          {variant === 'media' && onOpen && (
            <button
              type="button"
              aria-label={`Open ${title} in new tab`}
              title="Open in new tab"
              className={buttonStyle}
              onClick={onOpen}
            >
              <ExternalLink aria-hidden className="size-4" />
            </button>
          )}
          <button
            ref={trigger}
            type="button"
            aria-label={`File actions for ${title}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            title="File actions"
            className={buttonStyle}
            onClick={() => (menuOpen ? closeMenu() : openMenu())}
          >
            <MoreHorizontal aria-hidden className="size-4" />
          </button>
        </div>
      )}
      {menuOpen && (
        <Popover
          anchorRef={trigger}
          open
          align="end"
          onClose={() => closeMenu(false)}
          className="min-w-44"
        >
          <div
            ref={menu}
            role="menu"
            aria-label={`Actions for ${title}`}
            onKeyDown={handleMenuKey}
            className="rounded-lg border border-border bg-white p-1 shadow-lg"
          >
            {actions.map(({ label, icon: Icon, run }) => (
              <button
                key={label}
                type="button"
                role="menuitem"
                tabIndex={-1}
                className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-xs text-ink hover:bg-teal-50 focus:bg-teal-50 focus:outline-none"
                onClick={() => {
                  closeMenu()
                  run()
                }}
              >
                <Icon aria-hidden className="size-4" />
                {label}
              </button>
            ))}
          </div>
        </Popover>
      )}
    </div>
  )
}
