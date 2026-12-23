import { useState, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

interface EmptySectionAction {
  label: string
  icon: LucideIcon
}

interface TaskDetailSectionProps {
  title: string
  children: ReactNode
  number?: string
  id?: string
  badge?: ReactNode
  action?: ReactNode
  focused?: boolean
  emptyAction?: EmptySectionAction
  canReveal?: boolean
}

export function TaskDetailSection({
  title,
  children,
  number,
  id,
  badge,
  action,
  focused = false,
  emptyAction,
  canReveal = true,
}: TaskDetailSectionProps) {
  const [revealed, setRevealed] = useState(false)

  if (emptyAction && !revealed) {
    if (!canReveal) return null
    const Icon = emptyAction.icon
    return (
      <button
        type="button"
        data-empty-section-action={title}
        onClick={() => setRevealed(true)}
        className="flex h-12 w-full cursor-pointer items-center gap-3 rounded-lg px-2 text-left text-[14px] text-ink/85 transition-colors hover:bg-surface hover:text-ink"
      >
        <Icon className="size-[18px] shrink-0 text-muted" />
        <span>{emptyAction.label}</span>
      </button>
    )
  }

  return (
    <section
      id={id}
      data-detail-section={title}
      className={focused ? 'flex h-full min-h-0 flex-col' : 'group scroll-mt-5 py-4 first:pt-0'}
    >
      <div className="mb-2.5 flex min-h-6 items-center gap-2">
        {number ? (
          <span className="rounded border border-border px-1 py-px font-mono text-[10px] font-medium text-muted">
            {number}
          </span>
        ) : null}
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
          {title}
        </h2>
        {badge}
        {action}
      </div>
      <div className={focused ? 'min-h-0 flex-1' : undefined}>{children}</div>
    </section>
  )
}
