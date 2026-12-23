import type { MouseEvent } from 'react'
import { UserAvatar } from '@/shared/components/user-avatar'
import type { EmployeeRecord } from '../types'

const statusLabel: Record<string, { label: string; tone: string }> = {
  ON_LEAVE: { label: 'On leave', tone: 'bg-amber-50 text-amber-700' },
  RESIGNED: { label: 'Resigned', tone: 'bg-slate-100 text-slate-600' },
  TERMINATED: { label: 'Terminated', tone: 'bg-slate-100 text-slate-600' },
}

export function EmployeeCard({
  employee,
  onOpen,
  onContextMenu,
}: {
  employee: EmployeeRecord
  onOpen: () => void
  onContextMenu: (event: MouseEvent) => void
}) {
  const { firstName, lastName, designation, avatarUrl } = employee.user
  const name = `${firstName} ${lastName}`
  const role = [designation, employee.department].filter(Boolean).join(' · ')
  const status = statusLabel[employee.employmentStatus]

  return (
    <button
      type="button"
      onClick={onOpen}
      onContextMenu={onContextMenu}
      className="flex h-full w-full flex-col rounded-xl border border-border bg-white p-4 text-left transition-[border-color,box-shadow] hover:border-ink/20 hover:shadow-sm focus-visible:border-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/25"
    >
      <span className="flex w-full items-start gap-3">
        <UserAvatar name={name} src={avatarUrl} size="lg" />
        <span className="block min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate font-medium text-ink">{name}</span>
            {status ? (
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${status.tone}`}
              >
                {status.label}
              </span>
            ) : null}
          </span>
          {role ? <span className="mt-0.5 block truncate text-sm text-muted">{role}</span> : null}
          <span className="mt-0.5 block truncate text-xs text-muted/80">
            {employee.employeeCode}
          </span>
        </span>
      </span>
    </button>
  )
}
