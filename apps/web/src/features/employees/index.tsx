import { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { EmployeeOptionsSettings } from './components/employee-options-settings'
import { EmployeeCreateForm } from './components/employee-create-form'
import { DeleteEmployeeDialog } from './components/delete-employee-dialog'
import { EmployeeCollection } from './components/employee-collection'
import { EmployeeContextMenu } from './components/employee-context-menu'
import { EmployeeListToolbar } from './components/employee-list-toolbar'
import { useActiveUsers } from './api/active-users'
import { useEmployees } from './api/employees'
import { employeeList, type EmployeeScope } from './lib/employee-list'
import { openEmployeeProfile } from './lib/employee-profile-navigation'
import { useEmployeeViewStore } from './lib/employee-view-store'
import type { EmployeeRecord, EmployeeUserOption } from './types'

type UserOption = EmployeeUserOption

const emptyMessage = (scope: EmployeeScope) => {
  if (scope === 'former') return 'No former employees.'
  return scope === 'current' ? 'No current employees.' : 'No employees.'
}

export function EmployeesPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const employees = useEmployees()
  const users = useActiveUsers<UserOption>()
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [scope, setScope] = useState<EmployeeScope>('current')
  const view = useEmployeeViewStore((state) => state.view)
  const setView = useEmployeeViewStore((state) => state.setView)
  const [contextMenu, setContextMenu] = useState<{
    employee: EmployeeRecord
    position: { x: number; y: number }
  } | null>(null)
  const [deleting, setDeleting] = useState<EmployeeRecord | null>(null)

  const all = useMemo(() => employees.data ?? [], [employees.data])
  const list = useMemo(() => employeeList(all, { scope, search }), [all, scope, search])

  const employeeUserIds = useMemo(() => new Set(all.map((employee) => employee.userId)), [all])
  const availableUsers = (users.data ?? []).filter(
    (user) => !employeeUserIds.has(user.id) && user.role !== 'CLIENT',
  )
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1
            className="text-2xl text-ink md:text-3xl"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            {settingsOpen ? 'Employee settings' : 'Employees'}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {settingsOpen
              ? 'Manage the department and designation choices for employee records.'
              : 'Manage HR records and employee information.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSettingsOpen((value) => !value)}
            className="rounded-lg border border-border bg-panel px-4 py-2 text-sm font-medium text-ink hover:bg-warm"
          >
            {settingsOpen ? 'Back to employees' : 'Employee settings'}
          </button>
          {!settingsOpen && (
            <button
              data-manage="employees"
              type="button"
              onClick={() => setCreating((value) => !value)}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white"
            >
              {creating ? 'Close form' : 'Add employee'}
            </button>
          )}
        </div>
      </div>

      {settingsOpen ? (
        <EmployeeOptionsSettings />
      ) : (
        <>
          {creating ? (
            <EmployeeCreateForm
              users={availableUsers}
              colleagues={all}
              onDone={() => setCreating(false)}
            />
          ) : null}

          <EmployeeListToolbar
            search={search}
            onSearch={setSearch}
            scope={scope}
            onScope={setScope}
            counts={list.counts}
            view={view}
            onView={setView}
            shown={list.visible.length}
            total={list.scopedCount}
          />

          {list.visible.length ? (
            <EmployeeCollection
              employees={list.visible}
              view={view}
              onOpen={(employee) => openEmployeeProfile(navigate, location, employee.id)}
              onContextMenu={(employee, event) =>
                setContextMenu({ employee, position: { x: event.clientX, y: event.clientY } })
              }
            />
          ) : (
            <section className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted">
              {employees.isLoading
                ? 'Loading employees.'
                : all.length
                  ? search.trim()
                    ? `No employee matches "${search.trim()}".`
                    : emptyMessage(scope)
                  : 'No employee records yet. Add one to get started.'}
            </section>
          )}

          {contextMenu ? (
            <EmployeeContextMenu
              position={contextMenu.position}
              onClose={() => setContextMenu(null)}
              onDelete={() => setDeleting(contextMenu.employee)}
            />
          ) : null}
          {deleting ? (
            <DeleteEmployeeDialog
              employee={deleting}
              onClose={() => setDeleting(null)}
              onDeleted={() => setDeleting(null)}
            />
          ) : null}
        </>
      )}
    </div>
  )
}
