import { useTrashChildren } from '../hooks/use-trash'

interface TrashChildrenRowProps {
  entityType: string
  id: string
}

const CHILD_LABELS: Record<string, string> = {
  projects: 'Projects',
  conversations: 'Conversations',
  messages: 'Messages',
  contacts: 'Contacts',
  deliverables: 'Deliverables',
  members: 'Members',
}

export function TrashChildrenRow({ entityType, id }: TrashChildrenRowProps) {
  const { data, isLoading } = useTrashChildren(entityType, id, true)

  if (isLoading) {
    return (
      <tr>
        <td colSpan={4} className="px-6 py-3 text-xs text-muted">
          Loading children...
        </td>
      </tr>
    )
  }

  if (!data || Object.keys(data).length === 0) {
    return (
      <tr>
        <td colSpan={4} className="px-6 py-3 text-xs text-muted">
          No associated data
        </td>
      </tr>
    )
  }

  return (
    <>
      {Object.entries(data).map(([childType, items]) => {
        const arr = items as any[]
        if (!arr.length) return null
        return (
          <tr key={childType} className="bg-warm/30">
            <td className="px-4 py-2"></td>
            <td className="pl-10 pr-4 py-2 text-xs text-muted">
              {CHILD_LABELS[childType] || childType}
            </td>
            <td className="px-4 py-2 text-xs text-muted">{arr.length} records</td>
            <td className="px-4 py-2 text-xs text-muted">
              {arr
                .slice(0, 3)
                .map(
                  (item: any) =>
                    item.name ||
                    item.title ||
                    (item.content ? item.content.slice(0, 40) + '...' : ''),
                )
                .filter(Boolean)
                .join(', ')}
              {arr.length > 3 && ` +${arr.length - 3} more`}
            </td>
          </tr>
        )
      })}
    </>
  )
}
