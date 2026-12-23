import { useEffect, useRef, useState } from 'react'
import { useModalPortal } from '@/shared/components/modal'
import { SelectMenu } from '@/shared/components/select-menu'
import { summariseCondition } from './summary'
import type {
  AsyncEditorRegistry,
  FieldConfig,
  FilterCondition,
  FilterValue,
  LookupMap,
} from './types'
import { RenderEditor } from './value-editors'

interface FilterPillProps<F extends string, O extends string> {
  condition: FilterCondition<F, O>
  fieldByKey: Record<F, FieldConfig<F, O>>
  lookups: LookupMap
  operatorLabels: Record<string, string>
  asyncEditors?: AsyncEditorRegistry
  defaultValueForOp: (op: O) => FilterValue
  onChange: (patch: Partial<FilterCondition<F, O>>) => void
  onRemove: () => void
}

interface Draft<O extends string> {
  op: O
  value: FilterValue
}

function isDraftDirty<F extends string, O extends string>(
  draft: Draft<O>,
  source: FilterCondition<F, O>,
): boolean {
  if (draft.op !== source.op) return true
  return JSON.stringify(draft.value ?? null) !== JSON.stringify(source.value ?? null)
}

export function FilterPill<F extends string, O extends string>({
  condition,
  fieldByKey,
  lookups,
  operatorLabels,
  asyncEditors,
  defaultValueForOp,
  onChange,
  onRemove,
}: FilterPillProps<F, O>) {
  const createPortal = useModalPortal(() => {
    setOpen(false)
  })
  const cfg = fieldByKey[condition.field]
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState({ top: 0, left: 0 })
  // Local draft so the user can build up the filter without each keystroke /
  // checkbox triggering a refetch. Committed on Done or outside-click.
  const [draft, setDraft] = useState<Draft<O>>({ op: condition.op, value: condition.value })

  useEffect(() => {
    if (open) setDraft({ op: condition.op, value: condition.value })
  }, [open, condition.op, condition.value])

  useEffect(() => {
    if (!open || !triggerRef.current) return
    const rect = triggerRef.current.getBoundingClientRect()
    const popoverWidth = 320
    setPos({
      top: rect.bottom + 6,
      left: Math.min(rect.left, window.innerWidth - popoverWidth - 16),
    })
  }, [open])

  function commitAndClose() {
    if (isDraftDirty(draft, condition)) {
      onChange({ op: draft.op, value: draft.value })
    }
    setOpen(false)
  }

  const previewCondition: FilterCondition<F, O> = open
    ? { ...condition, op: draft.op, value: draft.value }
    : condition
  const summary = summariseCondition(previewCondition, fieldByKey, lookups, operatorLabels)
  const editorKind = cfg?.editorFor(draft.op) ?? 'none'

  return (
    <>
      <span className="inline-flex items-center bg-white border border-border rounded-full text-xs overflow-hidden">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => (open ? commitAndClose() : setOpen(true))}
          className="px-3 py-1 hover:bg-warm/60 text-ink"
        >
          {summary}
        </button>
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove filter"
          className="px-2 py-1 border-l border-border text-muted hover:text-ink hover:bg-warm/60"
        >
          ×
        </button>
      </span>

      {open &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[60]" onClick={commitAndClose} />
            <div
              className="fixed z-[61] w-80 bg-white border border-border rounded-xl shadow-xl p-3 space-y-2"
              style={{ top: pos.top, left: pos.left }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commitAndClose()
                } else if (e.key === 'Escape') {
                  e.preventDefault()
                  setOpen(false)
                }
              }}
            >
              <div className="text-[11px] uppercase tracking-wider text-muted font-medium">
                {cfg?.label ?? condition.field}
              </div>

              <SelectMenu<O>
                value={draft.op}
                options={(cfg?.operators ?? []).map((op) => ({
                  value: op,
                  label: operatorLabels[op] ?? op,
                }))}
                onChange={(nextOp) => setDraft({ op: nextOp, value: defaultValueForOp(nextOp) })}
                ariaLabel="Operator"
                className="w-full py-1.5!"
              />

              {editorKind !== 'none' && (
                <div>
                  <RenderEditor
                    kind={editorKind}
                    value={draft.value}
                    onChange={(v) => setDraft((d) => ({ ...d, value: v }))}
                    options={cfg?.options}
                    asyncEditors={asyncEditors}
                  />
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={commitAndClose}
                  className="text-xs text-ink hover:text-ink/80 px-2 py-1 font-medium"
                >
                  Done
                </button>
              </div>
            </div>
          </>,
          document.body,
        )}
    </>
  )
}
