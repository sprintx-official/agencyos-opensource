import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { SelectMenu } from '@/shared/components/select-menu'
import { useEffect, useRef, useState } from 'react'
import type {
  AsyncEditorRegistry,
  EditorProps,
  FieldOption,
  FilterDateRange,
  FilterNumericRange,
  FilterValue,
  ValueEditorKind,
} from './types'

function isRangeObject(v: unknown): v is { from?: unknown; to?: unknown } {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}

function asArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
}

const inputCls =
  'w-full text-sm px-2.5 py-1.5 border border-border rounded-md bg-white focus:outline-none focus:border-ink/40 focus:ring-1 focus:ring-ink/10'

function TextEditor({ value, onChange }: EditorProps) {
  const v = typeof value === 'string' ? value : ''
  return (
    <input
      type="text"
      className={inputCls}
      autoFocus
      value={v}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

function NumberEditor({ value, onChange }: EditorProps) {
  const v = typeof value === 'number' ? String(value) : ''
  return (
    <input
      type="number"
      className={inputCls}
      autoFocus
      value={v}
      onChange={(e) => {
        const raw = e.target.value
        if (raw === '') onChange('')
        else {
          const n = Number(raw)
          onChange(Number.isFinite(n) ? n : '')
        }
      }}
    />
  )
}

function parseNumericInput(raw: string): number | null {
  if (raw === '') return null
  const n = Number(raw)
  return Number.isFinite(n) ? n : null
}

function NumberRangeEditor({ value, onChange }: EditorProps) {
  const r = isRangeObject(value) ? value : {}
  const fromNum = typeof r.from === 'number' ? r.from : null
  const toNum = typeof r.to === 'number' ? r.to : null
  function update(patch: Partial<FilterNumericRange>) {
    const next: FilterNumericRange = { from: fromNum, to: toNum, ...patch }
    onChange(next)
  }
  const fromVal = fromNum != null ? String(fromNum) : ''
  const toVal = toNum != null ? String(toNum) : ''
  return (
    <div className="flex items-center gap-2">
      <input
        type="number"
        placeholder="from"
        className={inputCls}
        value={fromVal}
        onChange={(e) => update({ from: parseNumericInput(e.target.value) })}
      />
      <span className="text-xs text-muted">–</span>
      <input
        type="number"
        placeholder="to"
        className={inputCls}
        value={toVal}
        onChange={(e) => update({ to: parseNumericInput(e.target.value) })}
      />
    </div>
  )
}

function DateEditor({ value, onChange }: EditorProps) {
  const v = typeof value === 'string' ? value.slice(0, 10) : ''
  return (
    <DateInput
      type="date"
      className={inputCls}
      autoFocus
      value={v}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

function DateRangeEditor({ value, onChange }: EditorProps) {
  const r = isRangeObject(value) ? value : {}
  const fromStr = typeof r.from === 'string' ? r.from : null
  const toStr = typeof r.to === 'string' ? r.to : null
  function update(patch: Partial<FilterDateRange>) {
    const next: FilterDateRange = { from: fromStr, to: toStr, ...patch }
    onChange(next)
  }
  return (
    <div className="flex items-center gap-2">
      <DateInput
        type="date"
        className={inputCls}
        value={fromStr ? fromStr.slice(0, 10) : ''}
        onChange={(e) => update({ from: e.target.value || null })}
      />
      <span className="text-xs text-muted">–</span>
      <DateInput
        type="date"
        className={inputCls}
        value={toStr ? toStr.slice(0, 10) : ''}
        onChange={(e) => update({ to: e.target.value || null })}
      />
    </div>
  )
}

export function SingleEnumEditor({
  value,
  onChange,
  options = [],
}: EditorProps & { options?: FieldOption[] }) {
  const v = typeof value === 'string' ? value : ''
  return (
    <SelectMenu
      value={v}
      options={[{ value: '', label: '—' }, ...options]}
      onChange={onChange}
      ariaLabel="Value"
      className="w-full py-1.5!"
    />
  )
}

interface MultiEnumEditorProps extends EditorProps {
  options?: FieldOption[]
  searchable?: boolean
}

export function MultiEnumEditor({
  value,
  onChange,
  options = [],
  searchable,
}: MultiEnumEditorProps) {
  const selected = new Set(asArray(value))
  const [q, setQ] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  function toggle(v: string) {
    const next = new Set(selected)
    if (next.has(v)) next.delete(v)
    else next.add(v)
    onChange(Array.from(next))
  }

  const filtered = q
    ? options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()))
    : options

  return (
    <div className="space-y-2 min-w-[220px]">
      {searchable && (
        <input
          ref={inputRef}
          type="text"
          placeholder="Search…"
          className={inputCls}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      )}
      <div className="max-h-56 overflow-y-auto -mx-1">
        {filtered.length === 0 ? (
          <div className="px-2 py-3 text-xs text-muted text-center">No matches</div>
        ) : (
          filtered.map((opt, i) => {
            const checked = selected.has(opt.value)
            const showHeader = opt.group && opt.group !== filtered[i - 1]?.group
            return (
              <div key={opt.value}>
                {showHeader && (
                  <div className="px-2 pt-2 pb-1 text-[10px] font-medium text-muted uppercase tracking-wider">
                    {opt.group}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => toggle(opt.value)}
                  className="w-full flex items-center gap-2 px-2 py-1.5 text-sm rounded hover:bg-warm/60 text-left"
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-sm border flex items-center justify-center text-[10px] ${
                      checked ? 'bg-ink border-ink text-surface' : 'bg-white border-border'
                    }`}
                  >
                    {checked && '✓'}
                  </span>
                  <span className="truncate">{opt.label}</span>
                </button>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

interface RenderEditorProps {
  kind: ValueEditorKind
  value: FilterValue
  onChange: (next: FilterValue) => void
  options?: FieldOption[]
  asyncEditors?: AsyncEditorRegistry
}

export function RenderEditor({ kind, value, onChange, options, asyncEditors }: RenderEditorProps) {
  const rest = { value, onChange }
  switch (kind) {
    case 'text':
      return <TextEditor {...rest} />
    case 'number':
      return <NumberEditor {...rest} />
    case 'number-range':
      return <NumberRangeEditor {...rest} />
    case 'date':
      return <DateEditor {...rest} />
    case 'date-range':
      return <DateRangeEditor {...rest} />
    case 'single-enum':
      return <SingleEnumEditor {...rest} options={options} />
    case 'multi-enum':
      return <MultiEnumEditor {...rest} options={options} searchable={(options?.length ?? 0) > 6} />
    case 'none':
      return null
    default: {
      const AsyncEditor = asyncEditors?.[kind]
      if (AsyncEditor) {
        return <AsyncEditor {...rest} options={options} />
      }
      if (import.meta.env.DEV) {
        console.warn(`[FilterBar] No editor registered for kind "${kind}"`)
      }
      return null
    }
  }
}
