import { useState } from 'react'
import { MODULES, MODULE_KEYS, type AccessRole, type ModuleAccess } from '@agencyos/types'
import { roleLabel } from '@/shared/lib/constants'
import { useAccessHistory, useAccessRoles } from './hooks'
import { DeleteRoleDialog } from './delete-role-dialog'
import { RoleFormModal } from './role-form-modal'

const BUILT_IN = Object.entries(roleLabel)

const headingStyle = { fontFamily: "'Instrument Serif', Georgia, serif" }
const headCell = 'text-left px-4 py-2 text-xs font-medium text-muted uppercase tracking-wide'

const summary = (modules: ModuleAccess) =>
  MODULE_KEYS.filter((key) => modules[key])
    .map((key) => `${MODULES[key].label}${modules[key] === 'VIEW' ? ' (view)' : ''}`)
    .join(', ') || 'No access'

export function AccessRolesPage() {
  const { data: roles = [], isLoading, isError } = useAccessRoles()
  const [editing, setEditing] = useState<AccessRole | 'new' | null>(null)
  const [deleting, setDeleting] = useState<AccessRole | null>(null)

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl text-ink leading-tight" style={headingStyle}>
            Access Roles
          </h1>
          <p className="text-sm text-muted mt-1">Choose which modules each custom role can open.</p>
        </div>
        <button
          onClick={() => setEditing('new')}
          className="bg-accent text-surface text-sm font-medium px-4 py-2 rounded-md hover:bg-accent/90 transition-colors"
        >
          New role
        </button>
      </div>

      <div className="bg-white border border-border rounded-lg divide-y divide-border">
        {isLoading && <p className="p-4 text-sm text-muted">Loading…</p>}
        {isError && <p className="p-4 text-sm text-red-600">Failed to load roles.</p>}
        {!isLoading && !isError && roles.length === 0 && (
          <p className="p-4 text-sm text-muted">No custom roles yet.</p>
        )}
        {roles.map((role) => (
          <div key={role.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
            <div className="min-w-0 flex-1 basis-56">
              <p className="text-sm font-medium text-ink break-words">{role.name}</p>
              <p className="text-xs text-muted mt-0.5">{summary(role.modules)}</p>
              <p className="text-xs text-muted mt-1">
                {role.members.length === 0
                  ? 'No members'
                  : role.members.map((m) => `${m.firstName} ${m.lastName}`).join(', ')}
                {role.pendingInvites > 0 && ` · ${role.pendingInvites} pending invite(s)`}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setEditing(role)}
                aria-label={`Edit ${role.name}`}
                className="px-3 py-1.5 text-sm border border-border rounded-md text-ink hover:bg-warm transition-colors"
              >
                Edit
              </button>
              <button
                onClick={() => setDeleting(role)}
                aria-label={`Delete ${role.name}`}
                className="px-3 py-1.5 text-sm border border-border rounded-md text-red-600 hover:bg-warm transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      <section className="space-y-2">
        <h2 className="text-xl text-ink" style={headingStyle}>
          Built-in roles
        </h2>
        <p className="text-sm text-muted">
          These cannot be edited or deleted. Only owners manage roles, members and company settings.
        </p>
        <div className="flex flex-wrap gap-2">
          {BUILT_IN.map(([key, label]) => (
            <span
              key={key}
              className="rounded-full border border-border px-3 py-1 text-xs text-ink"
            >
              {label}
            </span>
          ))}
        </div>
      </section>

      <History />

      {editing && (
        <RoleFormModal
          role={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <DeleteRoleDialog role={deleting} roles={roles} onClose={() => setDeleting(null)} />
      )}
    </div>
  )
}

function History() {
  const { data: events = [] } = useAccessHistory()
  if (events.length === 0) return null
  return (
    <section className="space-y-2">
      <h2 className="text-xl text-ink" style={headingStyle}>
        History
      </h2>
      <div className="bg-white border border-border rounded-lg overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-surface">
              <th className={headCell}>When</th>
              <th className={headCell}>Who</th>
              <th className={headCell}>Change</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {events.map((event) => (
              <tr key={event.id} className="align-top">
                <td className="px-4 py-2 text-muted whitespace-nowrap">
                  {new Date(event.createdAt).toLocaleString()}
                </td>
                <td className="px-4 py-2 text-ink">{event.actorName}</td>
                <td className="px-4 py-2 text-muted min-w-[14rem]">{event.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
