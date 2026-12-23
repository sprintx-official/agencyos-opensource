import type { User } from '@agencyos/types'

interface TeamContextMenuProps {
  x: number
  y: number
  user: User
  viewerRole: string
  onClose: () => void
  onEdit: () => void
  onSetPassword: () => void
  onToggleStatus: () => void
  onManageClientProjects?: () => void
  onManageClientChatContacts?: () => void
}

export function TeamContextMenu({
  x,
  y,
  user,
  viewerRole,
  onClose,
  onEdit,
  onSetPassword,
  onToggleStatus,
  onManageClientProjects,
  onManageClientChatContacts,
}: TeamContextMenuProps) {
  const itemCls = 'w-full text-left px-3 py-1.5 text-xs text-ink hover:bg-warm transition-colors'
  const disabledCls =
    'w-full text-left px-3 py-1.5 text-xs text-muted cursor-not-allowed opacity-50'
  const lockedForHr = viewerRole === 'HR' && user.role === 'OWNER'

  return (
    <div
      className="fixed inset-0 z-40"
      onClick={onClose}
      onContextMenu={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div
        className="fixed z-50 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[160px]"
        style={{ left: x, top: y }}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="px-3 py-1 text-[10px] font-medium text-muted uppercase tracking-wider">
          {user.firstName} {user.lastName}
        </p>
        <button
          className={lockedForHr ? disabledCls : itemCls}
          disabled={lockedForHr}
          onClick={() => {
            if (lockedForHr) return
            onEdit()
            onClose()
          }}
        >
          Edit
        </button>
        <button
          className={lockedForHr ? disabledCls : itemCls}
          disabled={lockedForHr}
          onClick={() => {
            if (lockedForHr) return
            onSetPassword()
            onClose()
          }}
        >
          Set Password
        </button>
        {user.role === 'CLIENT' && onManageClientProjects && (
          <button
            className={itemCls}
            onClick={() => {
              onManageClientProjects()
              onClose()
            }}
          >
            Manage shared projects
          </button>
        )}
        {user.role === 'CLIENT' && onManageClientChatContacts && (
          <button
            className={itemCls}
            onClick={() => {
              onManageClientChatContacts()
              onClose()
            }}
          >
            Manage chat contacts
          </button>
        )}
        <div className="my-1 border-t border-border" />
        <button
          className={
            lockedForHr
              ? disabledCls
              : `w-full text-left px-3 py-1.5 text-xs transition-colors ${
                  user.status === 'ACTIVE'
                    ? 'text-red-600 hover:bg-red-50'
                    : 'text-green-700 hover:bg-green-50'
                }`
          }
          disabled={lockedForHr}
          onClick={() => {
            if (lockedForHr) return
            onToggleStatus()
            onClose()
          }}
        >
          {user.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
        </button>
      </div>
    </div>
  )
}
