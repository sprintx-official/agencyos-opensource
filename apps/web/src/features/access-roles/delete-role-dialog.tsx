import { useState } from 'react'
import type { AccessRole } from '@agencyos/types'
import { Modal } from '@/shared/components/modal'
import { SelectMenu } from '@/shared/components/select-menu'
import { labelClass, roleLabel } from '@/shared/lib/constants'
import { useDeleteAccessRole } from './hooks'

const BUILT_IN_TARGETS = ['BD', 'BD_MANAGER', 'BD_INTERN', 'BUILDER', 'TEAM_LEAD', 'HR'] as const

export function DeleteRoleDialog({
  role,
  roles,
  onClose,
}: {
  role: AccessRole
  roles: AccessRole[]
  onClose: () => void
}) {
  const [moveTo, setMoveTo] = useState('')
  const remove = useDeleteAccessRole(role.id, onClose)
  const holders = role.members.length + role.pendingInvites
  const options = [
    ...BUILT_IN_TARGETS.map((key) => ({ value: key as string, label: roleLabel[key] })),
    ...roles.filter((r) => r.id !== role.id).map((r) => ({ value: r.id, label: r.name })),
  ]

  return (
    <Modal open onClose={onClose} ariaLabel={`Delete role ${role.name}`}>
      <div className="bg-white rounded-xl border border-border shadow-xl w-full max-w-md modal-panel p-6 space-y-4">
        <h2 className="text-sm font-semibold text-ink uppercase tracking-wider break-words">
          Delete {role.name}?
        </h2>
        {holders === 0 ? (
          <p className="text-sm text-muted">Nobody has this role. This cannot be undone.</p>
        ) : (
          <>
            <p className="text-sm text-muted">
              {role.members.length} member(s) and {role.pendingInvites} pending invite(s) have this
              role. Choose where to move them.
            </p>
            <div>
              <p className={labelClass}>Move them to</p>
              <SelectMenu
                value={moveTo}
                options={options}
                onChange={setMoveTo}
                placeholder="Choose a role"
                ariaLabel="Move them to"
              />
            </div>
          </>
        )}
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-muted hover:text-ink transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={remove.isPending || (holders > 0 && !moveTo)}
            onClick={() => remove.mutate(moveTo ? { moveTo: moveTo as 'BUILDER' } : {})}
            className="bg-red-600 text-white rounded-lg px-5 py-2 text-sm font-medium hover:bg-red-700 transition-colors disabled:opacity-40"
          >
            {remove.isPending ? 'Deleting...' : 'Delete role'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
