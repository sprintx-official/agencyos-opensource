import { useEffect, useRef, type ReactNode } from 'react'

export function DocMenu({
  children,
  label,
  onClose,
}: {
  children: ReactNode
  label: string
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const timer = setTimeout(
      () => ref.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus(),
      0,
    )
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-white shadow-md">
      <div
        ref={ref}
        role="menu"
        aria-label={label}
        className="max-h-[min(280px,50dvh)] min-w-44 overflow-y-auto overscroll-contain p-1"
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            onClose()
            return
          }
          const buttons = [
            ...(ref.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []),
          ]
          const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
          let next: number
          if (event.key === 'ArrowDown') next = (index + 1) % buttons.length
          else if (event.key === 'ArrowUp') next = (index - 1 + buttons.length) % buttons.length
          else if (event.key === 'Home') next = 0
          else if (event.key === 'End') next = buttons.length - 1
          else if (event.key === 'Tab') {
            onClose()
            return
          } else return
          event.preventDefault()
          buttons[next]?.focus()
        }}
      >
        {children}
      </div>
    </div>
  )
}

export const docMenuItemClass =
  'flex w-full cursor-pointer items-center gap-2 rounded px-2 py-1 text-left text-[11px] leading-4 text-ink hover:bg-warm focus:bg-warm focus:outline-none disabled:cursor-not-allowed disabled:opacity-40'
