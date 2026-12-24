import { useState } from 'react'
import { SelectMenu } from '@/shared/components/select-menu'
import { useEmployees } from '@/features/employees/api/employees'
import { LeaveAllocationsEditor } from './leave-allocations-editor'

export function AdminAllocationsTab() {
  const { data: employees } = useEmployees()
  const [userId, setUserId] = useState('')
  const employeeOptions = (employees ?? []).map((employee) => ({
    value: employee.userId,
    label: [`${employee.user.firstName} ${employee.user.lastName}`, employee.user.role]
      .filter(Boolean)
      .join(' — '),
  }))

  return (
    <div>
      <div className="mb-4">
        <SelectMenu
          ariaLabel="Employee"
          value={userId}
          options={employeeOptions}
          onChange={setUserId}
          placeholder="Select an employee…"
          searchable
          className="min-w-60"
        />
      </div>
      {userId ? (
        <LeaveAllocationsEditor userId={userId} />
      ) : (
        <div className="bg-white border border-border rounded-lg p-8 text-center text-muted text-sm">
          Pick an employee to view or edit their allocations.
        </div>
      )}
    </div>
  )
}
