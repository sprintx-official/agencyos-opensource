import { useCanManage } from '@/shared/lib/access'
import { useMemo } from 'react'
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd'
import { Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useMaskCurrency } from '@/shared/components/money'
import { CANDIDATE_KANBAN_COLUMNS, CANDIDATE_KANBAN_COLUMN_ACCENT } from '@/shared/lib/constants'
import { extractErrorMessage } from '@/shared/lib/api'
import { useUpdateCandidateStatus } from '../../api'
import type { CandidateDTO, CandidateStatus } from '../../types'
import { educationDegreeLabel } from './detail/candidate-detail-utils'

const salaryFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

interface CandidateKanbanProps {
  candidates: CandidateDTO[]
  onOpen: (candidate: CandidateDTO) => void
  onEdit: (candidate: CandidateDTO) => void
  onDelete: (candidate: CandidateDTO) => void
  onContextMenu: (x: number, y: number, candidate: CandidateDTO) => void
  readOnly?: boolean
}

function CandidateCard({
  candidate,
  onOpen,
  onEdit,
  onDelete,
  readOnly,
}: {
  candidate: CandidateDTO
  onOpen: () => void
  onEdit: () => void
  onDelete: () => void
  readOnly?: boolean
}) {
  const mask = useMaskCurrency()
  const c = candidate
  const eduParts = [
    c.educationLevel ? educationDegreeLabel(c.educationLevel) : null,
    c.graduationYear ? `(${c.graduationYear})` : null,
  ]
    .filter(Boolean)
    .join(' ')
  const eduTail = [c.institute, c.city].filter(Boolean).join(', ')

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-ink leading-snug truncate">{c.name}</h3>
      <div className="space-y-1.5 text-xs text-muted">
        <div>
          <span className="font-medium text-ink">Current Salary:</span>{' '}
          {mask(c.currentSalary, {
            fallback: '—',
            format: (value) => salaryFormatter.format(value),
          })}
        </div>
        <div>
          <span className="font-medium text-ink">Expected Salary:</span>{' '}
          {mask(c.expectedSalary, {
            fallback: '—',
            format: (value) => salaryFormatter.format(value),
          })}
        </div>
        <div>
          <span className="font-medium text-ink">Experience:</span>{' '}
          {c.experienceYears != null ? `${c.experienceYears} Years` : '—'}
        </div>
        {(eduParts || eduTail) && (
          <div>
            <span className="font-medium text-ink">Education:</span>{' '}
            {[eduParts, eduTail].filter(Boolean).join(' - ')}
          </div>
        )}
        {c.phone && (
          <div>
            <span className="font-medium text-ink">Contact:</span> {c.phone}
          </div>
        )}
      </div>
      <div className="flex items-center justify-between pt-2 border-t border-border">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onOpen()
          }}
          className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline cursor-pointer"
        >
          View Application
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
        {!readOnly && (
          <div className="flex items-center gap-1">
            <button
              data-manage="hiring"
              type="button"
              title="Edit candidate"
              onClick={(e) => {
                e.stopPropagation()
                onEdit()
              }}
              className="text-muted hover:text-ink hover:bg-warm rounded p-1.5 transition-colors cursor-pointer"
            >
              <Pencil size={14} />
            </button>
            <button
              data-manage="hiring"
              type="button"
              title="Delete candidate"
              onClick={(e) => {
                e.stopPropagation()
                onDelete()
              }}
              className="text-muted hover:text-red-600 hover:bg-red-50 rounded p-1.5 transition-colors cursor-pointer"
            >
              <Trash2 size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export function CandidateKanban({
  candidates,
  onOpen,
  onEdit,
  onDelete,
  onContextMenu,
  readOnly = false,
}: CandidateKanbanProps) {
  const canManage = useCanManage('hiring')
  const updateStatus = useUpdateCandidateStatus()

  const byStatus = useMemo(() => {
    const map: Record<string, CandidateDTO[]> = {}
    for (const col of CANDIDATE_KANBAN_COLUMNS) map[col.id] = []
    for (const c of candidates) {
      if (map[c.status]) map[c.status]!.push(c)
    }
    return map
  }, [candidates])

  const handleDragEnd = (result: DropResult) => {
    if (readOnly) return
    const { destination, source, draggableId } = result
    if (!destination || destination.droppableId === source.droppableId) return
    const newStatus = destination.droppableId as CandidateStatus
    updateStatus.mutate(
      { id: draggableId, status: newStatus },
      { onError: (err) => toast.error(extractErrorMessage(err, 'Failed to update status')) },
    )
  }

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <div className="h-[calc(100dvh-21rem)] min-h-80 overflow-x-auto overflow-y-hidden pb-2">
        <div className="flex gap-4 h-full min-w-max">
          {CANDIDATE_KANBAN_COLUMNS.map((col) => {
            const colCandidates = byStatus[col.id] ?? []
            const accent = CANDIDATE_KANBAN_COLUMN_ACCENT[col.id] ?? {
              borderT: 'border-t-border',
              text: 'text-muted',
            }
            return (
              <div key={col.id} className="flex flex-col w-72 shrink-0 h-full min-h-0">
                <div
                  className={`shrink-0 flex items-center justify-between bg-white rounded-t-lg border border-border border-t-2 ${accent.borderT} px-4 py-3`}
                >
                  <span className={`text-sm font-semibold ${accent.text}`}>{col.label}</span>
                  <span className="bg-warm text-muted text-xs font-medium rounded-full px-2 py-0.5 tabular-nums">
                    {colCandidates.length}
                  </span>
                </div>

                <Droppable droppableId={col.id}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`flex-1 min-h-0 overflow-y-auto space-y-3 rounded-b-lg border border-t-0 border-border p-3 transition-colors ${
                        snapshot.isDraggingOver ? 'bg-warm/60' : 'bg-surface'
                      }`}
                    >
                      {colCandidates.map((candidate, index) => (
                        <Draggable
                          key={candidate.id}
                          draggableId={candidate.id}
                          index={index}
                          isDragDisabled={readOnly || !canManage}
                        >
                          {(dragProvided, dragSnapshot) => (
                            <div
                              ref={dragProvided.innerRef}
                              {...dragProvided.draggableProps}
                              {...dragProvided.dragHandleProps}
                              onContextMenu={(e) => {
                                e.preventDefault()
                                onContextMenu(e.clientX, e.clientY, candidate)
                              }}
                              className={`bg-white border border-border rounded-xl shadow-sm p-4 hover:shadow-md transition-shadow ${
                                dragSnapshot.isDragging ? 'shadow-lg rotate-1' : ''
                              }`}
                            >
                              <CandidateCard
                                candidate={candidate}
                                onOpen={() => onOpen(candidate)}
                                onEdit={() => onEdit(candidate)}
                                onDelete={() => onDelete(candidate)}
                                readOnly={readOnly}
                              />
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {colCandidates.length === 0 && (
                        <p className="text-xs text-muted/70 text-center py-8">No candidates</p>
                      )}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </div>
            )
          })}
        </div>
      </div>
    </DragDropContext>
  )
}
