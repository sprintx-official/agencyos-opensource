import { useEffect, useRef, useState } from 'react'
import { Check, ListChecks, NotebookPen, Plus, Trash2 } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import type { MeetingInfo } from '../types'
import { updateMeetingWorkspace } from '../api'
import {
  parseMeetingAgenda,
  serializeMeetingAgenda,
  type MeetingAgendaItem,
} from '../meeting-agenda-items'

type WorkspaceVariant = 'page' | 'huddle'

function createAgendaItem(): MeetingAgendaItem {
  return { id: crypto.randomUUID(), text: '', completed: false }
}

function SaveState({
  pending,
  saved,
  variant,
}: {
  pending: boolean
  saved: boolean
  variant: WorkspaceVariant
}) {
  return (
    <span
      className={
        variant === 'huddle'
          ? 'text-xs text-white/45'
          : 'inline-flex items-center gap-1.5 text-xs text-muted'
      }
    >
      {variant === 'page' && <Check className="size-3.5" />}
      {pending ? 'Saving...' : saved ? 'Saved' : 'Unsaved'}
    </span>
  )
}

export function AgendaChecklist({
  meeting,
  canManage,
  variant = 'page',
}: {
  meeting: MeetingInfo
  canManage: boolean
  variant?: WorkspaceVariant
}) {
  const queryClient = useQueryClient()
  const sourceValue = meeting.agendaText ?? ''
  const [items, setItems] = useState(() => parseMeetingAgenda(sourceValue))
  const [saved, setSaved] = useState(true)
  const [focusItemId, setFocusItemId] = useState<string | null>(null)
  const inputRefs = useRef(new Map<string, HTMLInputElement>())
  const completedCount = items.filter((item) => item.completed).length
  const dark = variant === 'huddle'

  useEffect(() => {
    setItems(parseMeetingAgenda(sourceValue))
    setSaved(true)
  }, [sourceValue])

  useEffect(() => {
    if (!focusItemId) return
    inputRefs.current.get(focusItemId)?.focus()
    setFocusItemId(null)
  }, [focusItemId, items])

  const saveMutation = useMutation({
    mutationFn: (nextItems: MeetingAgendaItem[]) =>
      updateMeetingWorkspace(meeting.id, { agendaText: serializeMeetingAgenda(nextItems) }),
    onSuccess: () => {
      setSaved(true)
      queryClient.invalidateQueries({ queryKey: ['meetings', meeting.id] })
      queryClient.invalidateQueries({ queryKey: ['meetings'] })
    },
    onError: (error: unknown) => {
      toast.error(extractErrorMessage(error, 'Failed to save agenda'))
    },
  })

  function updateItems(nextItems: MeetingAgendaItem[], save = true) {
    setItems(nextItems)
    setSaved(false)
    if (save) saveMutation.mutate(nextItems)
  }

  function addAgendaItem() {
    const item = createAgendaItem()
    updateItems([...items, item], false)
    setFocusItemId(item.id)
  }

  return (
    <div className="flex min-w-0 flex-col">
      <div
        className={
          dark
            ? 'mb-3 flex items-center justify-between gap-3'
            : 'mb-4 flex min-h-10 items-start justify-between gap-3'
        }
      >
        <div className={dark ? 'flex items-center gap-2' : 'flex min-w-0 items-start gap-2.5'}>
          <span
            className={
              dark
                ? 'grid size-7 shrink-0 place-items-center rounded-md bg-white/[0.08] text-white/80'
                : 'grid size-8 shrink-0 place-items-center rounded-lg bg-warm text-ink'
            }
          >
            <ListChecks className="size-4" />
          </span>
          <div>
            <h2
              className={
                dark ? 'text-sm font-semibold text-white' : 'text-sm font-semibold text-ink'
              }
            >
              Agenda
            </h2>
            <p className={dark ? 'mt-0.5 text-xs text-white/45' : 'mt-0.5 text-xs text-muted'}>
              {items.length
                ? `${completedCount} of ${items.length} complete`
                : 'Plan the discussion'}
            </p>
          </div>
        </div>
        {canManage && (
          <SaveState pending={saveMutation.isPending} saved={saved} variant={variant} />
        )}
      </div>
      {items.length ? (
        <ul
          className={
            dark
              ? 'overflow-hidden rounded-lg border border-white/[0.08] bg-black/10'
              : 'overflow-hidden rounded-lg border border-border bg-white'
          }
        >
          {items.map((item) => (
            <li
              key={item.id}
              className={
                dark
                  ? 'group flex min-h-10 items-center gap-2.5 border-b border-white/[0.07] px-3 py-2 last:border-b-0'
                  : 'group flex min-h-11 items-center gap-2.5 border-b border-border/70 px-3 py-2 last:border-b-0 hover:bg-warm/30'
              }
            >
              <input
                type="checkbox"
                checked={item.completed}
                disabled={!canManage}
                onChange={() =>
                  updateItems(
                    items.map((current) =>
                      current.id === item.id
                        ? { ...current, completed: !current.completed }
                        : current,
                    ),
                  )
                }
                className="size-4 rounded border-white/20 accent-white disabled:cursor-default"
              />
              {canManage ? (
                <input
                  ref={(element) => {
                    if (element) inputRefs.current.set(item.id, element)
                    else inputRefs.current.delete(item.id)
                  }}
                  value={item.text}
                  onChange={(event) =>
                    updateItems(
                      items.map((current) =>
                        current.id === item.id ? { ...current, text: event.target.value } : current,
                      ),
                      false,
                    )
                  }
                  onBlur={() => updateItems(items)}
                  placeholder="Agenda item"
                  className={
                    dark
                      ? 'min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/35'
                      : 'min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted'
                  }
                />
              ) : (
                <span
                  className={
                    dark
                      ? `min-w-0 flex-1 text-sm ${item.completed ? 'text-white/35 line-through' : 'text-white/80'}`
                      : `min-w-0 flex-1 text-sm ${item.completed ? 'text-muted line-through' : 'text-ink'}`
                  }
                >
                  {item.text}
                </span>
              )}
              {canManage && (
                <button
                  type="button"
                  onClick={() => updateItems(items.filter((current) => current.id !== item.id))}
                  className={
                    dark
                      ? 'text-white/35 opacity-0 transition hover:text-red-300 group-hover:opacity-100'
                      : 'text-muted opacity-0 transition hover:text-tag-red-text group-hover:opacity-100'
                  }
                  aria-label={`Remove ${item.text || 'agenda item'}`}
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div
          className={
            dark
              ? 'flex min-h-32 flex-col items-center justify-center rounded-lg border border-dashed border-white/[0.14] bg-black/10 px-5 py-5 text-center'
              : 'flex min-h-44 flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-warm/20 px-5 text-center'
          }
        >
          <p
            className={
              dark ? 'text-sm font-medium text-white/80' : 'mt-3 text-sm font-medium text-ink'
            }
          >
            Build the agenda
          </p>
          <p
            className={
              dark
                ? 'mt-1 max-w-52 text-xs leading-5 text-white/45'
                : 'mt-1 max-w-52 text-xs leading-5 text-muted'
            }
          >
            Add the topics you want to cover and check them off as you go.
          </p>
          {canManage && (
            <button
              type="button"
              onClick={addAgendaItem}
              className={
                dark
                  ? 'mt-3 inline-flex min-h-8 items-center gap-1.5 rounded-md bg-white px-3 text-xs font-semibold text-zinc-900 hover:bg-white/90'
                  : 'mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-ink px-3 text-xs font-semibold text-white hover:bg-ink/90'
              }
            >
              <Plus className="size-3.5" />
              Add first item
            </button>
          )}
        </div>
      )}
      {canManage && items.length > 0 && (
        <button
          type="button"
          onClick={addAgendaItem}
          className={
            dark
              ? 'mt-2 inline-flex min-h-8 items-center gap-1.5 self-start rounded-md px-2 text-xs font-semibold text-white/75 hover:bg-white/[0.08]'
              : 'mt-3 inline-flex min-h-9 items-center gap-1.5 self-start rounded-lg px-2 text-xs font-semibold text-ink hover:bg-warm'
          }
        >
          <Plus className="size-4" />
          Add agenda item
        </button>
      )}
    </div>
  )
}

export function NotesEditor({
  meeting,
  canManage,
  variant = 'page',
}: {
  meeting: MeetingInfo
  canManage: boolean
  variant?: WorkspaceVariant
}) {
  const queryClient = useQueryClient()
  const sourceValue = meeting.notes ?? ''
  const [value, setValue] = useState(sourceValue)
  const [saved, setSaved] = useState(true)
  const dark = variant === 'huddle'
  useEffect(() => {
    setValue(sourceValue)
    setSaved(true)
  }, [sourceValue])
  const saveMutation = useMutation({
    mutationFn: () => updateMeetingWorkspace(meeting.id, { notes: value }),
    onSuccess: () => {
      setSaved(true)
      queryClient.invalidateQueries({ queryKey: ['meetings', meeting.id] })
      queryClient.invalidateQueries({ queryKey: ['meetings'] })
    },
    onError: (error: unknown) => {
      toast.error(extractErrorMessage(error, 'Failed to save meeting notes'))
    },
  })

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div
        className={
          dark
            ? 'mb-3 flex items-center justify-between gap-3'
            : 'mb-4 flex min-h-10 items-start justify-between gap-3'
        }
      >
        <div className={dark ? 'flex items-center gap-2' : 'flex min-w-0 items-start gap-2.5'}>
          <span
            className={
              dark
                ? 'grid size-7 shrink-0 place-items-center rounded-md bg-white/[0.08] text-white/80'
                : 'grid size-8 shrink-0 place-items-center rounded-lg bg-warm text-ink'
            }
          >
            <NotebookPen className="size-4" />
          </span>
          <div>
            <h2
              className={
                dark ? 'text-sm font-semibold text-white' : 'text-sm font-semibold text-ink'
              }
            >
              {dark ? 'Notes' : 'Meeting notes'}
            </h2>
            <p className={dark ? 'mt-0.5 text-xs text-white/45' : 'mt-0.5 text-xs text-muted'}>
              Decisions, context, and follow-ups
            </p>
          </div>
        </div>
        {canManage && (
          <SaveState pending={saveMutation.isPending} saved={saved} variant={variant} />
        )}
      </div>
      {canManage ? (
        <textarea
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            setSaved(false)
          }}
          onBlur={() => saveMutation.mutate()}
          placeholder="Write notes as the meeting happens..."
          className={
            dark
              ? 'min-h-40 flex-1 resize-none rounded-lg border border-white/[0.08] bg-black/10 px-3 py-2.5 text-sm leading-6 text-white/85 outline-none placeholder:text-white/35 focus:border-white/25 focus:ring-2 focus:ring-white/10'
              : 'min-h-72 w-full flex-1 resize-none rounded-lg border border-transparent bg-warm/30 px-4 py-3 text-sm leading-6 text-ink outline-none transition placeholder:text-muted focus:border-ink/20 focus:bg-white focus:ring-2 focus:ring-ink/5'
          }
        />
      ) : (
        <p
          className={
            dark
              ? `whitespace-pre-wrap text-sm leading-6 ${value ? 'text-white/75' : 'text-white/40'}`
              : `whitespace-pre-wrap text-sm leading-6 ${value ? 'text-ink/80' : 'text-muted'}`
          }
        >
          {value || 'No meeting notes added yet.'}
        </p>
      )}
    </div>
  )
}
