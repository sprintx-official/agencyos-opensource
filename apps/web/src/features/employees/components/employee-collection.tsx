import type { MouseEvent } from 'react'
import type { EmployeeView } from '../lib/employee-view-store'
import type { EmployeeRecord } from '../types'
import { EmployeeCard } from './employee-card'
import { EmployeeRow } from './employee-row'

export function EmployeeCollection({
  employees,
  view,
  onOpen,
  onContextMenu,
}: {
  employees: EmployeeRecord[]
  view: EmployeeView
  onOpen: (employee: EmployeeRecord) => void
  onContextMenu: (employee: EmployeeRecord, event: MouseEvent) => void
}) {
  const handlers = (employee: EmployeeRecord) => ({
    employee,
    onOpen: () => onOpen(employee),
    onContextMenu: (event: MouseEvent) => {
      event.preventDefault()
      onContextMenu(employee, event)
    },
  })

  if (view === 'cards') {
    return (
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {employees.map((employee) => (
          <li key={employee.id}>
            <EmployeeCard {...handlers(employee)} />
          </li>
        ))}
      </ul>
    )
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-white">
      <table className="w-full min-w-[800px] text-sm">
        <thead>
          <tr className="border-b border-border bg-surface text-left text-xs font-medium uppercase tracking-wide text-muted">
            <th className="px-4 py-2">Employee</th>
            <th className="px-4 py-2">Department</th>
            <th className="px-4 py-2">Designation</th>
            <th className="px-4 py-2">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {employees.map((employee) => (
            <EmployeeRow key={employee.id} {...handlers(employee)} />
          ))}
        </tbody>
      </table>
    </div>
  )
}
