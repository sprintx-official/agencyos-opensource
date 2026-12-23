import type { MouseEvent } from 'react'
import { UserAvatar } from '@/shared/components/user-avatar'
import type { EmployeeRecord } from '../types'
import { EmploymentStatusBadge } from './employee-badges'

export function EmployeeRow({
  employee,
  onOpen,
  onContextMenu,
}: {
  employee: EmployeeRecord
  onOpen: () => void
  onContextMenu: (event: MouseEvent) => void
}) {
  const { firstName, lastName } = employee.user

  return (
    <tr
      onClick={onOpen}
      onContextMenu={onContextMenu}
      className="cursor-pointer transition-colors hover:bg-warm"
    >
      <td className="px-4 py-2">
        <div className="flex items-center gap-2.5">
          <UserAvatar name={`${firstName} ${lastName}`} src={employee.user.avatarUrl} size="sm" />
          <div className="min-w-0 leading-tight">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onOpen()
              }}
              className="block max-w-full truncate text-left font-medium text-ink focus-visible:outline-2 focus-visible:outline-accent"
            >
              {firstName} {lastName}
            </button>
            <span className="text-xs text-muted">{employee.employeeCode}</span>
          </div>
        </div>
      </td>
      <td className="px-4 py-2 text-muted">{employee.department ?? '—'}</td>
      <td className="px-4 py-2 text-muted">{employee.user.designation ?? '—'}</td>
      <td className="px-4 py-2">
        <EmploymentStatusBadge status={employee.employmentStatus} />
      </td>
    </tr>
  )
}
