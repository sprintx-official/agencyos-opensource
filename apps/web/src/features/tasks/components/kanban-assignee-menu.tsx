import type { UserInfo } from '@agencyos/types'
import { UserAvatar } from '@/shared/components/user-avatar'
import { FieldMenu } from './kanban-card-primitives'
import { inputClass, type MenuPosition } from './kanban-card-fields'

interface Props {
  position: MenuPosition | null
  trigger: HTMLElement | null
  onClose: () => void
  query: string
  onQuery: (value: string) => void
  users: UserInfo[]
  onSelect: (id: string | null) => void
}

export function KanbanAssigneeMenu({
  position,
  trigger,
  onClose,
  query,
  onQuery,
  users,
  onSelect,
}: Props) {
  return (
    <FieldMenu position={position} trigger={trigger} onClose={onClose} label="Assign task">
      <input
        aria-label="Search assignees"
        autoFocus
        value={query}
        onChange={(event) => onQuery(event.target.value)}
        placeholder="Search people..."
        className={`${inputClass} mb-1.5`}
      />
      <div data-assignee-menu className="h-56 overflow-y-auto">
        <button
          type="button"
          onClick={() => onSelect(null)}
          className="w-full rounded px-2.5 py-2 text-left text-xs text-muted hover:bg-warm"
        >
          Unassigned
        </button>
        {users.map((user) => (
          <button
            key={user.id}
            type="button"
            onClick={() => onSelect(user.id)}
            className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-xs hover:bg-warm"
          >
            <UserAvatar
              name={`${user.firstName} ${user.lastName}`}
              src={user.avatarUrl}
              userId={user.id}
              size="xs"
            />
            {user.firstName} {user.lastName}
          </button>
        ))}
        {users.length === 0 && <p className="px-2.5 py-3 text-xs text-muted">No people found</p>}
      </div>
    </FieldMenu>
  )
}
