import { useEffect, useMemo, useRef, useState } from 'react'
import { useModalPortal } from '@/shared/components/modal'
import { SelectMenu } from '@/shared/components/select-menu'
import type { AsyncEditorRegistry, FieldConfig, FilterCondition, FilterValue } from './types'
import { RenderEditor } from './value-editors'

interface AddFilterButtonProps<F extends string, O extends string> {
  fields: FieldConfig<F, O>[]
  operatorLabels: Record<string, string>
  categoryLabels?: Record<string, string>
  asyncEditors?: AsyncEditorRegistry
  defaultValueForOp: (op: O) => FilterValue
  onPick: (c: Omit<FilterCondition<F, O>, 'id'>) => void
}

type Stage<F extends string, O extends string> =
  | { kind: 'picker' }
  | { kind: 'editor'; field: FieldConfig<F, O> }

export function AddFilterButton<F extends string, O extends string>({
  fields,
  operatorLabels,
  categoryLabels,
  asyncEditors,
  defaultValueForOp,
  onPick,
}: AddFilterButtonProps<F, O>) {
  const createPortal = useModalPortal(() => {
    close()
  })
  const triggerRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [stage, setStage] = useState<Stage<F, O>>({ kind: 'picker' })
  const [q, setQ] = useState('')
  const [pos, setPos] = useState({ top: 0, left: 0 })

  // Draft until Done, so partial conditions never reach the URL
  const [draftOp, setDraftOp] = useState<O | null>(null)
  const [draftValue, setDraftValue] = useState<FilterValue>(undefined)

  useEffect(() => {
    if (!open) {
      setStage({ kind: 'picker' })
      setQ('')
      return
    }
    if (!triggerRef.current) return
    const rect = triggerRef.current.getBoundingClientRect()
    setPos({ top: rect.bottom + 6, left: Math.min(rect.left, window.innerWidth - 320 - 16) })
    setTimeout(() => inputRef.current?.focus(), 0)
  }, [open])

  const grouped = useMemo(() => {
    const filtered = q
      ? fields.filter((c) => c.label.toLowerCase().includes(q.toLowerCase()))
      : fields
    const hasCategories = filtered.some((c) => c.category)
    if (!hasCategories) {
      return [['', filtered]] as [string, FieldConfig<F, O>[]][]
    }
    const map = new Map<string, FieldConfig<F, O>[]>()
    for (const c of filtered) {
      const key = c.category ?? ''
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(c)
    }
    return Array.from(map.entries())
  }, [q, fields])

  function pick(cfg: FieldConfig<F, O>) {
    setStage({ kind: 'editor', field: cfg })
    setDraftOp(cfg.defaultOp)
    setDraftValue(defaultValueForOp(cfg.defaultOp))
  }

  function commit() {
    if (stage.kind !== 'editor' || draftOp == null) return
    onPick({ field: stage.field.field, op: draftOp, value: draftValue })
    setOpen(false)
  }

  function close() {
    setOpen(false)
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1 text-xs px-3 py-1 rounded-full border border-dashed border-border text-muted hover:text-ink hover:border-ink/30 hover:bg-warm/40"
      >
        <span className="text-sm leading-none">+</span>
        Filter
      </button>

      {open &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[60]" onClick={close} />
            <div
              className="fixed z-[61] w-80 bg-white border border-border rounded-xl shadow-xl p-2"
              style={{ top: pos.top, left: pos.left }}
              onKeyDown={(e) => {
                if (stage.kind === 'editor' && e.key === 'Enter') {
                  e.preventDefault()
                  commit()
                } else if (e.key === 'Escape') {
                  e.preventDefault()
                  close()
                }
              }}
            >
              {stage.kind === 'picker' ? (
                <PickerView
                  inputRef={inputRef}
                  q={q}
                  setQ={setQ}
                  grouped={grouped}
                  categoryLabels={categoryLabels}
                  onPick={pick}
                />
              ) : (
                draftOp != null && (
                  <EditorView
                    field={stage.field}
                    op={draftOp}
                    value={draftValue}
                    operatorLabels={operatorLabels}
                    asyncEditors={asyncEditors}
                    onOpChange={(op) => {
                      setDraftOp(op)
                      setDraftValue(defaultValueForOp(op))
                    }}
                    onValueChange={setDraftValue}
                    onBack={() => setStage({ kind: 'picker' })}
                    onDone={commit}
                  />
                )
              )}
            </div>
          </>,
          document.body,
        )}
    </>
  )
}

function PickerView<F extends string, O extends string>({
  inputRef,
  q,
  setQ,
  grouped,
  categoryLabels,
  onPick,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>
  q: string
  setQ: (v: string) => void
  grouped: [string, FieldConfig<F, O>[]][]
  categoryLabels?: Record<string, string>
  onPick: (cfg: FieldConfig<F, O>) => void
}) {
  return (
    <>
      <input
        ref={inputRef}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search filters…"
        className="w-full text-sm px-2.5 py-1.5 border border-border rounded-md mb-2 focus:outline-none focus:border-ink/40 focus:ring-1 focus:ring-ink/10"
      />
      <div className="max-h-72 overflow-y-auto -mx-1 px-1">
        {grouped.length === 0 && (
          <div className="px-2 py-3 text-xs text-muted text-center">No matches</div>
        )}
        {grouped.map(([cat, items]) => (
          <div key={cat || '_'} className="mb-1">
            {cat && (
              <div className="px-2 pt-1.5 pb-0.5 text-[10px] uppercase tracking-wider text-muted font-medium">
                {categoryLabels?.[cat] ?? cat}
              </div>
            )}
            {items.map((cfg) => (
              <button
                key={cfg.field}
                type="button"
                onClick={() => onPick(cfg)}
                className="w-full text-left px-2 py-1.5 text-sm rounded hover:bg-warm/60"
              >
                {cfg.label}
              </button>
            ))}
          </div>
        ))}
      </div>
    </>
  )
}

function EditorView<F extends string, O extends string>({
  field,
  op,
  value,
  operatorLabels,
  asyncEditors,
  onOpChange,
  onValueChange,
  onBack,
  onDone,
}: {
  field: FieldConfig<F, O>
  op: O
  value: FilterValue
  operatorLabels: Record<string, string>
  asyncEditors?: AsyncEditorRegistry
  onOpChange: (op: O) => void
  onValueChange: (v: FilterValue) => void
  onBack: () => void
  onDone: () => void
}) {
  const editorKind = field.editorFor(op)
  return (
    <div className="space-y-2 p-1">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="text-[11px] uppercase tracking-wider text-muted hover:text-ink font-medium flex items-center gap-1"
        >
          <span aria-hidden>‹</span>
          {field.label}
        </button>
      </div>

      <SelectMenu<O>
        value={op}
        options={field.operators.map((o) => ({ value: o, label: operatorLabels[o] ?? o }))}
        onChange={onOpChange}
        ariaLabel="Operator"
        className="w-full py-1.5!"
      />

      {editorKind !== 'none' && (
        <RenderEditor
          kind={editorKind}
          value={value}
          onChange={onValueChange}
          options={field.options}
          asyncEditors={asyncEditors}
        />
      )}

      <div className="flex justify-end pt-1">
        <button
          type="button"
          onClick={onDone}
          className="text-xs text-ink hover:text-ink/80 px-2 py-1 font-medium"
        >
          Done
        </button>
      </div>
    </div>
  )
}
