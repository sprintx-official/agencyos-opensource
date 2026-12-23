import { useState, useEffect } from 'react'

interface CountdownState {
  days: number
  hours: number
  minutes: number
  overdue: boolean
  urgency: 'overdue' | 'urgent' | 'warning' | 'normal'
}

function computeCountdown(deadline: string): CountdownState {
  const diff = new Date(deadline).getTime() - Date.now()
  const absDiff = Math.abs(diff)
  const days = Math.floor(absDiff / (1000 * 60 * 60 * 24))
  const hours = Math.floor((absDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
  const minutes = Math.floor((absDiff % (1000 * 60 * 60)) / (1000 * 60))
  const overdue = diff < 0

  let urgency: CountdownState['urgency'] = 'normal'
  if (overdue) urgency = 'overdue'
  else if (diff < 24 * 60 * 60 * 1000) urgency = 'urgent'
  else if (diff < 48 * 60 * 60 * 1000) urgency = 'warning'

  return { days, hours, minutes, overdue, urgency }
}

const numberColor: Record<CountdownState['urgency'], string> = {
  overdue: 'text-red-600',
  urgent: 'text-red-600',
  warning: 'text-amber-600',
  normal: 'text-ink',
}

interface DeadlineCountdownProps {
  label: string
  deadline: string | null
}

export function DeadlineCountdown({ label, deadline }: DeadlineCountdownProps) {
  const [state, setState] = useState<CountdownState | null>(
    deadline ? computeCountdown(deadline) : null,
  )

  useEffect(() => {
    if (!deadline) return
    setState(computeCountdown(deadline))
    const interval = setInterval(() => setState(computeCountdown(deadline)), 60_000)
    return () => clearInterval(interval)
  }, [deadline])

  if (!state || !deadline) return null

  const numClass = `text-2xl font-semibold tabular-nums ${numberColor[state.urgency]}`
  const unitClass = 'text-[10px] uppercase text-muted tracking-wider'
  const titleText = state.overdue ? 'Overdue' : 'Time left to deliver'
  const titleColor = state.overdue ? 'text-red-600' : 'text-muted'

  return (
    <div className="bg-white border border-border rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <span className={`text-xs font-medium ${titleColor}`}>{titleText}</span>
        <span className="text-[10px] text-muted uppercase tracking-wider">{label}</span>
      </div>

      {state.overdue ? (
        <p className="text-sm font-medium text-red-600">
          Overdue by {state.days > 0 ? `${state.days} day${state.days !== 1 ? 's' : ''} ` : ''}
          {state.hours} hour{state.hours !== 1 ? 's' : ''}
        </p>
      ) : (
        <div className="flex items-center">
          <div className="flex-1 text-center">
            <p className={numClass}>{String(state.days).padStart(2, '0')}</p>
            <p className={unitClass}>Days</p>
          </div>
          <div className="w-px h-8 bg-border" />
          <div className="flex-1 text-center">
            <p className={numClass}>{String(state.hours).padStart(2, '0')}</p>
            <p className={unitClass}>Hours</p>
          </div>
          <div className="w-px h-8 bg-border" />
          <div className="flex-1 text-center">
            <p className={numClass}>{String(state.minutes).padStart(2, '0')}</p>
            <p className={unitClass}>Minutes</p>
          </div>
        </div>
      )}
    </div>
  )
}
