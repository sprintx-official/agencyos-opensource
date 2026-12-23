interface WidgetCardProps {
  title: string
  meta?: React.ReactNode
  action?: React.ReactNode
  bodyClassName?: string
  children: React.ReactNode
}

export function WidgetCard({ title, meta, action, bodyClassName, children }: WidgetCardProps) {
  return (
    <div className="bg-white border border-border rounded-xl">
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-border">
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        {action ?? (
          <span className="text-[11px] uppercase tracking-wider font-semibold text-muted">
            {meta}
          </span>
        )}
      </div>
      <div className={bodyClassName ?? 'p-5'}>{children}</div>
    </div>
  )
}
