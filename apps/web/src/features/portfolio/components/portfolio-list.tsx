import { useCanManage } from '@/shared/lib/access'
import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { DragDropContext, Draggable, Droppable, type DropResult } from '@hello-pangea/dnd'
import { GripVertical, ImageOff, Star } from 'lucide-react'
import type { PortfolioEntryDetail, PortfolioStatus, PortfolioVisibility } from '@agencyos/types'
import { cn } from '@/shared/lib/utils'
import { PortfolioListMenu, type PortfolioListMenuState } from './portfolio-list-menu'
import { moveItem, moveTarget, type PortfolioMove } from './portfolio-list-order'

const statusLabel: Record<PortfolioStatus, string> = {
  DRAFT: 'Draft',
  SCHEDULED: 'Scheduled',
  PUBLISHED: 'Published',
  ARCHIVED: 'Archived',
}

const statusTone: Record<PortfolioStatus, string> = {
  DRAFT: 'bg-[#f1f1ec] text-[#5d5d57]',
  SCHEDULED: 'bg-sky-50 text-sky-700',
  PUBLISHED: 'bg-emerald-50 text-emerald-700',
  ARCHIVED: 'bg-[#f1f1ec] text-[#9a9a92]',
}

const visibilityLabel: Record<PortfolioVisibility, string> = {
  PUBLIC: 'Named',
  ANONYMOUS: 'Anonymous',
  PRIVATE: 'Private',
}

const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' })

function readiness(entry: PortfolioEntryDetail) {
  if (entry.caseStudyOutdated) return 'Case study needs refresh'
  if (!entry.assets.some(({ role }) => role === 'CASE_STUDY')) return 'Case study missing'
  if (!entry.assets.some(({ role }) => role === 'COVER_IMAGE')) return 'Cover image missing'
  return null
}

interface PortfolioListProps {
  entries: PortfolioEntryDetail[]
  canReorder?: boolean
  onReorder?: (entries: PortfolioEntryDetail[]) => void
  onToggleFeatured?: (entry: PortfolioEntryDetail) => void
  onMarkCurrent?: (entry: PortfolioEntryDetail) => void
}

export function PortfolioList({
  entries,
  canReorder = false,
  onReorder = () => undefined,
  onToggleFeatured = () => undefined,
  onMarkCurrent = () => undefined,
}: PortfolioListProps) {
  const canManage = useCanManage('portfolio')
  const [menu, setMenu] = useState<PortfolioListMenuState | null>(null)
  const closeMenu = useCallback(() => setMenu(null), [])

  if (entries.length === 0) {
    return (
      <div className="rounded-xl border border-dashed p-12 text-center text-sm text-muted">
        No portfolio entries found.
      </div>
    )
  }

  function move(index: number, to: PortfolioMove) {
    const target = moveTarget(index, entries.length, to)
    if (target !== index) onReorder(moveItem(entries, index, target))
  }

  function onDragEnd({ source, destination }: DropResult) {
    if (!destination || destination.index === source.index) return
    onReorder(moveItem(entries, source.index, destination.index))
  }

  return (
    <>
      <DragDropContext onDragEnd={onDragEnd}>
        <Droppable droppableId="portfolio-list" isDropDisabled={!canReorder}>
          {(droppable) => (
            <div
              className="overflow-hidden rounded-xl border border-[#e5e5e1] bg-white"
              ref={droppable.innerRef}
              {...droppable.droppableProps}
            >
              {entries.map((entry, index) => (
                <Draggable
                  draggableId={entry.id}
                  index={index}
                  isDragDisabled={!canReorder || !canManage}
                  key={entry.id}
                >
                  {(draggable, snapshot) => (
                    <div
                      className={cn(
                        'relative grid grid-cols-[20px_36px_minmax(0,1fr)_auto] items-center gap-3 border-b border-[#eeeeea] bg-white px-3 py-1.5 transition-colors last:border-0 hover:bg-[#fafaf7] md:grid-cols-[20px_36px_minmax(0,1fr)_90px_90px_56px_28px]',
                        snapshot.isDragging && 'rounded-lg shadow-lg',
                      )}
                      onContextMenu={(event) => {
                        event.preventDefault()
                        setMenu({ x: event.clientX, y: event.clientY, entry, index })
                      }}
                      ref={draggable.innerRef}
                      {...draggable.draggableProps}
                    >
                      <span
                        aria-label={`Reorder ${entry.title}`}
                        className={cn(
                          'relative z-10 flex justify-center text-[#b5b5ad]',
                          canReorder ? 'cursor-grab hover:text-[#5d5d57]' : 'invisible',
                        )}
                        {...draggable.dragHandleProps}
                      >
                        <GripVertical className="size-4" />
                      </span>
                      <PortfolioThumb entry={entry} />
                      <div className="flex min-w-0 items-center gap-3">
                        <Link
                          className="max-w-[45%] shrink-0 truncate text-sm font-medium text-[#252521] after:absolute after:inset-0"
                          to={`/portfolio/${entry.id}`}
                        >
                          {entry.title}
                        </Link>
                        {readiness(entry) && (
                          <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] text-amber-700">
                            {readiness(entry)}
                          </span>
                        )}
                        <span className="min-w-0 truncate text-xs text-muted">{entry.summary}</span>
                      </div>
                      <span className="hidden text-sm text-[#5d5d57] md:block">
                        {visibilityLabel[entry.visibility]}
                      </span>
                      <span
                        className={cn(
                          'hidden w-fit rounded-full px-2 py-0.5 text-xs md:block',
                          statusTone[entry.status],
                        )}
                      >
                        {statusLabel[entry.status]}
                      </span>
                      <span className="hidden text-xs text-muted md:block">
                        {dateFormat.format(new Date(entry.updatedAt))}
                      </span>
                      <button
                        data-manage="portfolio"
                        aria-label={entry.featured ? 'Remove from featured' : 'Feature on website'}
                        aria-pressed={entry.featured}
                        className="relative z-10 flex justify-center"
                        onClick={() => onToggleFeatured(entry)}
                        title={entry.featured ? 'Featured on website' : 'Feature on website'}
                        type="button"
                      >
                        <Star
                          className={cn(
                            'size-4',
                            entry.featured
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-[#cfcfc7] hover:text-[#5d5d57]',
                          )}
                        />
                      </button>
                    </div>
                  )}
                </Draggable>
              ))}
              {droppable.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>
      {menu && (
        <PortfolioListMenu
          canReorder={canReorder}
          menu={menu}
          onClose={closeMenu}
          onMarkCurrent={onMarkCurrent}
          onMove={move}
          onToggleFeatured={onToggleFeatured}
          total={entries.length}
        />
      )}
    </>
  )
}

function PortfolioThumb({ entry }: { entry: PortfolioEntryDetail }) {
  const cover = entry.assets.find(({ role }) => role === 'COVER_IMAGE')
  return (
    <div className="flex size-9 items-center justify-center overflow-hidden rounded-md bg-[#f1f1ec]">
      {cover ? (
        <img alt="" className="size-full object-cover" loading="lazy" src={cover.url} />
      ) : (
        <ImageOff className="size-4 text-[#b5b5ad]" />
      )}
    </div>
  )
}
