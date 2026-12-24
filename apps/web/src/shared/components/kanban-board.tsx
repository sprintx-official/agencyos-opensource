import { useCanManage } from '@/shared/lib/access'
import type { CSSProperties, MouseEvent, ReactNode } from 'react'
import {
  DragDropContext,
  Droppable,
  Draggable,
  type DropResult,
  type DraggableStateSnapshot,
} from '@hello-pangea/dnd'

interface KanbanColumn<TId extends string = string> {
  id: TId
  label: ReactNode
}

export interface KanbanBoardProps<T, TId extends string = string> {
  columns: readonly KanbanColumn<TId>[]
  itemsByColumn: Record<string, T[]>
  getItemId: (item: T) => string
  onDragEnd: (result: DropResult) => void
  renderColumnHeader: (column: KanbanColumn<TId>, items: T[]) => ReactNode
  renderCard: (item: T, index: number, snapshot: DraggableStateSnapshot) => ReactNode
  getCardClassName: (item: T, snapshot: DraggableStateSnapshot) => string
  getDroppableClassName: (isDraggingOver: boolean) => string
  droppableContentClassName?: string
  containerClassName: string
  columnClassName: string
  getColumnStyle?: (column: KanbanColumn<TId>) => CSSProperties
  renderEmpty?: (column: KanbanColumn<TId>, isDraggingOver: boolean) => ReactNode
  renderAfterItems?: (column: KanbanColumn<TId>, items: T[]) => ReactNode
  renderColumnFooter?: (column: KanbanColumn<TId>, items: T[]) => ReactNode
  isDragDisabled?: (item: T) => boolean
  getCardProps?: (item: T) => Record<string, unknown>
  onCardClick?: (item: T, snapshot: DraggableStateSnapshot) => void
  onCardContextMenu?: (item: T, e: MouseEvent) => void
}

export function KanbanBoard<T, TId extends string = string>({
  columns,
  itemsByColumn,
  getItemId,
  onDragEnd,
  renderColumnHeader,
  renderCard,
  getCardClassName,
  getDroppableClassName,
  droppableContentClassName,
  containerClassName,
  columnClassName,
  getColumnStyle,
  renderEmpty,
  renderAfterItems,
  renderColumnFooter,
  isDragDisabled,
  getCardProps,
  onCardClick,
  onCardContextMenu,
}: KanbanBoardProps<T, TId>) {
  const canManage = useCanManage('')
  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <div className={containerClassName}>
        {columns.map((col) => {
          const items = itemsByColumn[col.id] ?? []

          return (
            <div key={col.id} className={columnClassName} style={getColumnStyle?.(col)}>
              {renderColumnHeader(col, items)}

              <Droppable droppableId={col.id}>
                {(provided, snapshot) => {
                  const content = (
                    <>
                      {items.map((item, index) => {
                        const id = getItemId(item)
                        return (
                          <Draggable
                            key={id}
                            draggableId={id}
                            index={index}
                            isDragDisabled={!canManage || isDragDisabled?.(item)}
                          >
                            {(dragProvided, dragSnapshot) => (
                              <div
                                ref={dragProvided.innerRef}
                                {...dragProvided.draggableProps}
                                {...dragProvided.dragHandleProps}
                                {...getCardProps?.(item)}
                                onClick={
                                  onCardClick ? () => onCardClick(item, dragSnapshot) : undefined
                                }
                                onContextMenu={
                                  onCardContextMenu
                                    ? (e) => {
                                        e.preventDefault()
                                        onCardContextMenu(item, e)
                                      }
                                    : undefined
                                }
                                className={getCardClassName(item, dragSnapshot)}
                              >
                                {renderCard(item, index, dragSnapshot)}
                              </div>
                            )}
                          </Draggable>
                        )
                      })}

                      {items.length === 0 && renderEmpty?.(col, snapshot.isDraggingOver)}

                      {provided.placeholder}

                      {renderAfterItems?.(col, items)}
                    </>
                  )
                  return (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={getDroppableClassName(snapshot.isDraggingOver)}
                    >
                      {droppableContentClassName ? (
                        <div className={droppableContentClassName}>{content}</div>
                      ) : (
                        content
                      )}
                    </div>
                  )
                }}
              </Droppable>

              {renderColumnFooter?.(col, items)}
            </div>
          )
        })}
      </div>
    </DragDropContext>
  )
}
