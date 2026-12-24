import { useCanManage } from '@/shared/lib/access'
import { useMemo } from 'react'
import { Link } from 'react-router'
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd'
import { toast } from 'sonner'
import {
  ACCOUNT_PIPELINE_COLUMNS,
  accountStatusBadge,
  accountSourceBadge,
} from '@/shared/lib/constants'
import { getAvatarColor, getInitials } from '@/shared/lib/utils'
import { Money } from '@/shared/components/money'
import type { Account } from '@agencyos/types'

const DEFAULT_SOURCE_BADGE = { bg: 'bg-gray-100', text: 'text-gray-500', label: 'Unknown' }

function AccountKanbanCard({ account }: { account: Account }) {
  const initials = getInitials(account.name)
  const colorClass = getAvatarColor(account.name)
  const sourceBadge = account.source
    ? (accountSourceBadge[account.source] ?? DEFAULT_SOURCE_BADGE)
    : null

  return (
    <Link to={`/accounts/${account.id}`} className="block space-y-2 no-underline text-ink">
      <div className="flex items-center gap-2.5">
        <div
          className={`w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-semibold shrink-0 ${colorClass}`}
        >
          {initials}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium leading-snug truncate">{account.name}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {sourceBadge && (
          <span
            className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${sourceBadge.bg} ${sourceBadge.text}`}
          >
            {sourceBadge.label}
          </span>
        )}
        {account.country && <span className="text-[10px] text-muted">{account.country}</span>}
      </div>

      {account.lastContactDate && (
        <p className="text-[10px] text-muted">
          Last contact: {new Date(account.lastContactDate).toLocaleDateString()}
        </p>
      )}

      {account.estimatedValue != null && (
        <p className="text-xs font-medium text-ink mt-1">
          <Money amount={account.estimatedValue} />
        </p>
      )}
    </Link>
  )
}

interface AccountPipelineProps {
  clients: Account[]
  onStatusChange: (id: string, status: string) => void
}

export function AccountPipeline({ clients, onStatusChange }: AccountPipelineProps) {
  const canManage = useCanManage('accounts')
  const accountById = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients])

  const clientsByStatus = useMemo(() => {
    const map: Record<string, Account[]> = {}
    for (const col of ACCOUNT_PIPELINE_COLUMNS) map[col.id] = []
    for (const c of clients) {
      if (map[c.status]) map[c.status].push(c)
    }
    return map
  }, [clients])

  function onDragEnd(result: DropResult) {
    if (!result.destination) return
    const newStatus = result.destination.droppableId
    const accountId = result.draggableId
    const account = accountById.get(accountId)
    if (!account || account.status === newStatus) return
    const oldStatus = account.status
    onStatusChange(accountId, newStatus)
    toast(`Status changed to ${newStatus.charAt(0) + newStatus.slice(1).toLowerCase()}`, {
      action: {
        label: 'Undo',
        onClick: () => onStatusChange(accountId, oldStatus),
      },
      duration: 5000,
    })
  }

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <div className="flex gap-4 overflow-x-auto pb-4">
        {ACCOUNT_PIPELINE_COLUMNS.map((col) => {
          const colClients = clientsByStatus[col.id] ?? []
          const badge = accountStatusBadge[col.id] ?? accountStatusBadge.PROSPECT

          return (
            <div
              key={col.id}
              className="min-w-[280px] w-[280px] shrink-0 flex flex-col max-h-[calc(100vh-260px)]"
            >
              <div className="flex items-center justify-between mb-3 px-3 py-2 rounded-lg border bg-gray-50 border-border shrink-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-semibold uppercase tracking-wider px-2 py-0.5 rounded ${badge.bg} ${badge.text}`}
                  >
                    {col.label}
                  </span>
                  <span className="text-xs text-muted font-medium">({colClients.length})</span>
                </div>
              </div>

              <Droppable droppableId={col.id}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`flex-1 min-h-[120px] overflow-y-auto space-y-2 rounded-lg p-2 transition-colors ${
                      snapshot.isDraggingOver ? 'bg-gray-100' : 'bg-gray-50/50'
                    }`}
                  >
                    {colClients.map((account, index) => (
                      <Draggable
                        key={account.id}
                        draggableId={account.id}
                        index={index}
                        isDragDisabled={!canManage}
                      >
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                            className={`bg-white border border-border rounded-lg shadow-sm p-3 cursor-pointer hover:shadow-md transition-shadow ${
                              snapshot.isDragging ? 'shadow-lg rotate-1' : ''
                            }`}
                          >
                            <AccountKanbanCard account={account} />
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </div>
          )
        })}
      </div>
    </DragDropContext>
  )
}
