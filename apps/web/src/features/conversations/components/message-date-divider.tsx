import { fullDate } from '../types'

export function MessageDateDivider({ date }: { date: string }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <div className="flex-1 h-px bg-border" />
      <span className="text-[11px] text-muted shrink-0 font-medium">{fullDate(date)}</span>
      <div className="flex-1 h-px bg-border" />
    </div>
  )
}
