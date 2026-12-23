import { DatePickerPanel } from '@/shared/components/date-time-picker/date-picker-panel'
import { useEffect, useRef, useState } from 'react'
import { CalendarDays, Clock3, Flag, Folder, ListChecks, Tag, Timer, UserRound } from 'lucide-react'
import { useModalPortal } from '@/shared/components/modal'
import { dueDateUrgency } from '../tasks.utils'
import {
  formatKanbanDate,
  stop,
  toDateInputValue,
  type Editor,
  type MenuPosition,
  type TaskPatch,
} from './kanban-card-fields'

export function PriorityFlag() {
  return (
    <Flag data-priority-flag aria-hidden className="h-3.5 w-3.5 shrink-0" fill="currentColor" />
  )
}

export function FieldMenu({
  children,
  position,
  trigger,
  onClose,
  label = 'Edit task field',
  autoFocus = true,
}: {
  children: React.ReactNode
  position: MenuPosition | null
  trigger?: HTMLElement | null
  onClose: () => void
  label?: string
  autoFocus?: boolean
}) {
  const createPortal = useModalPortal(() => {
    onClose()
  })
  const panel = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const root = panel.current
    if (!root) return
    const focusable = () =>
      Array.from(
        root.querySelectorAll<HTMLElement>('input, button, select, [tabindex="0"]'),
      ).filter((node) => !node.hasAttribute('disabled'))
    if (autoFocus) focusable()[0]?.focus()
    const owns = (target: Node) =>
      root.contains(target) ||
      Array.from(root.querySelectorAll('[aria-controls]')).some((node) =>
        document.getElementById(node.getAttribute('aria-controls') ?? '')?.contains(target),
      )
    const dismiss = (event: PointerEvent) => {
      if (owns(event.target as Node) || trigger?.contains(event.target as Node)) return
      closeRef.current()
    }
    const keyboard = (event: KeyboardEvent) => {
      if (!root.contains(event.target as Node)) return
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        closeRef.current()
        trigger?.focus()
      } else if (
        ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) &&
        !['INPUT', 'SELECT'].includes(document.activeElement?.tagName ?? '')
      ) {
        event.preventDefault()
        const options = focusable()
        const current = options.indexOf(document.activeElement as HTMLElement)
        const next =
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? options.length - 1
              : (current + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length
        options[next]?.focus()
      }
    }
    document.addEventListener('pointerdown', dismiss, true)
    document.addEventListener('keydown', keyboard, true)
    return () => {
      document.removeEventListener('pointerdown', dismiss, true)
      document.removeEventListener('keydown', keyboard, true)
    }
  }, [trigger, autoFocus])
  if (!position) return null
  return createPortal(
    <div
      ref={panel}
      role="dialog"
      aria-label={label}
      data-kanban-field-menu
      style={position}
      className="fixed z-[100] max-h-[calc(100vh-16px)] min-w-[208px] overflow-y-auto rounded-lg border border-border bg-white p-1.5 shadow-lg [&_button]:cursor-pointer"
      onClick={stop}
      onPointerDown={stop}
    >
      {children}
    </div>,
    document.body,
  )
}

const fieldIcons = {
  assignee: UserRound,
  priority: Flag,
  project: Folder,
  deliverable: ListChecks,
  startDate: CalendarDays,
  dueDate: CalendarDays,
  tags: Tag,
  timeEstimate: Timer,
  timeLogged: Clock3,
}

export function MetaRow({
  ref,
  field,
  label,
  editable = false,
  onActivate,
  children,
}: {
  ref?: React.Ref<HTMLDivElement>
  field: Exclude<Editor, null> | 'tags' | 'timeEstimate' | 'timeLogged'
  label: string
  editable?: boolean
  onActivate?: (event: React.MouseEvent | React.KeyboardEvent) => void
  children: React.ReactNode
}) {
  const Icon = fieldIcons[field]
  const activateOnKey = (event: React.KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    onActivate?.(event)
  }
  return (
    <div
      ref={ref}
      data-kanban-field={field}
      title={label}
      aria-label={onActivate ? label : undefined}
      onPointerDown={onActivate ? stop : undefined}
      role={onActivate ? 'button' : undefined}
      tabIndex={onActivate ? 0 : undefined}
      onClick={
        onActivate
          ? (event) => {
              stop(event)
              onActivate(event)
            }
          : undefined
      }
      onKeyDown={onActivate ? activateOnKey : undefined}
      className={`flex h-7 min-w-0 items-center gap-2 overflow-hidden rounded px-1 ${editable ? 'transition-colors hover:bg-warm/60' : ''} ${onActivate ? 'cursor-pointer' : ''}`}
    >
      {field !== 'priority' && <Icon aria-hidden className="h-3.5 w-3.5 shrink-0 text-muted" />}
      <span className="sr-only">{label}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

export function DateField({
  label,
  value,
  editor,
  activeEditor,
  canEdit,
  onOpen,
  onClose,
  onSave,
}: {
  label: string
  value: string | null
  editor: 'startDate' | 'dueDate'
  activeEditor: Editor
  canEdit: boolean
  onOpen: (editor: Editor, event: React.MouseEvent | React.KeyboardEvent) => void
  onClose: () => void
  onSave: (data: TaskPatch) => Promise<unknown>
}) {
  const anchor = useRef<HTMLDivElement>(null)
  const inFlight = useRef(false)
  const [busy, setBusy] = useState(false)
  const dateColor = editor === 'dueDate' ? dueDateUrgency(value).className : 'text-ink'
  function close(restoreFocus = true) {
    if (inFlight.current) return
    onClose()
    if (restoreFocus) anchor.current?.focus()
  }
  async function choose(date: string) {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    try {
      if (date !== toDateInputValue(value)) await onSave({ [editor]: date || null })
      onClose()
      anchor.current?.focus()
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }
  return (
    <MetaRow
      ref={anchor}
      field={editor}
      label={label}
      editable={canEdit}
      onActivate={canEdit ? (event) => onOpen(editor, event) : undefined}
    >
      <div
        data-date-value
        className={`flex h-6 max-w-[160px] items-center gap-1 text-xs ${dateColor}`}
      >
        <span className="truncate">{formatKanbanDate(value)}</span>
      </div>
      {activeEditor === editor && (
        <DatePickerPanel
          value={toDateInputValue(value)}
          anchor={anchor}
          onChoose={choose}
          onClose={close}
          busy={busy}
        />
      )}
    </MetaRow>
  )
}
