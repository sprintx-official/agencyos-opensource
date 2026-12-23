import type { ReactNode } from 'react'
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react'

export const inputClass =
  'w-full rounded-lg border border-[#dcdcd6] bg-white px-3 py-2 text-sm font-normal outline-none focus:border-[#85857c]'

export function Field({
  label,
  value,
  onChange,
  multiline = false,
  rows = 3,
  placeholder,
  hint,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  multiline?: boolean
  rows?: number
  placeholder?: string
  hint?: ReactNode
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-[#353530]">{label}</span>
      {multiline ? (
        <textarea
          aria-label={label}
          className={`${inputClass} resize-y`}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          rows={rows}
          value={value}
        />
      ) : (
        <input
          aria-label={label}
          className={inputClass}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          value={value}
        />
      )}
      {hint}
    </label>
  )
}

export function SectionCard({
  title,
  description,
  action,
  children,
}: {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="space-y-4 rounded-xl border border-[#e5e5e1] bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function move<T>(items: T[], from: number, to: number) {
  if (to < 0 || to >= items.length) return items
  const next = [...items]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

export function ListEditor<T>({
  label,
  items,
  onChange,
  create,
  render,
}: {
  label: string
  items: T[]
  onChange: (items: T[]) => void
  create: () => T
  render: (item: T, update: (item: T) => void, index: number) => ReactNode
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-[#353530]">{label}</span>
        <button
          aria-label={`Add ${label}`}
          className="rounded-lg border px-2.5 py-1 text-xs"
          onClick={() => onChange([...items, create()])}
          type="button"
        >
          Add
        </button>
      </div>
      {items.length === 0 && <p className="text-xs text-muted">None yet.</p>}
      {items.map((item, index) => (
        <div
          className="flex gap-2 rounded-lg bg-[#fafaf7] p-3"
          data-testid={`${label}-row`}
          key={index}
        >
          <div className="min-w-0 flex-1 space-y-2">
            {render(
              item,
              (updated) => onChange(items.map((current, i) => (i === index ? updated : current))),
              index,
            )}
          </div>
          <div className="flex shrink-0 flex-col gap-1">
            <button
              aria-label={`Move ${label} ${index + 1} up`}
              className="rounded p-1 text-muted hover:text-ink disabled:opacity-30"
              disabled={index === 0}
              onClick={() => onChange(move(items, index, index - 1))}
              type="button"
            >
              <ArrowUp size={14} />
            </button>
            <button
              aria-label={`Move ${label} ${index + 1} down`}
              className="rounded p-1 text-muted hover:text-ink disabled:opacity-30"
              disabled={index === items.length - 1}
              onClick={() => onChange(move(items, index, index + 1))}
              type="button"
            >
              <ArrowDown size={14} />
            </button>
            <button
              aria-label={`Remove ${label} ${index + 1}`}
              className="rounded p-1 text-red-600"
              onClick={() => onChange(items.filter((_, i) => i !== index))}
              type="button"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}

export function StringListEditor({
  label,
  items,
  onChange,
  multiline = false,
}: {
  label: string
  items: string[]
  onChange: (items: string[]) => void
  multiline?: boolean
}) {
  return (
    <ListEditor
      create={() => ''}
      items={items}
      label={label}
      onChange={onChange}
      render={(value, update, index) =>
        multiline ? (
          <textarea
            aria-label={`${label} ${index + 1}`}
            className={`${inputClass} resize-y`}
            onChange={(event) => update(event.target.value)}
            rows={2}
            value={value}
          />
        ) : (
          <input
            aria-label={`${label} ${index + 1}`}
            className={inputClass}
            onChange={(event) => update(event.target.value)}
            value={value}
          />
        )
      }
    />
  )
}

export function TitledListEditor({
  label,
  items,
  onChange,
}: {
  label: string
  items: Array<{ title: string; body: string }>
  onChange: (items: Array<{ title: string; body: string }>) => void
}) {
  return (
    <ListEditor
      create={() => ({ title: '', body: '' })}
      items={items}
      label={label}
      onChange={onChange}
      render={(item, update, index) => (
        <>
          <input
            aria-label={`${label} ${index + 1} title`}
            className={inputClass}
            onChange={(event) => update({ ...item, title: event.target.value })}
            placeholder="Title"
            value={item.title}
          />
          <textarea
            aria-label={`${label} ${index + 1} body`}
            className={`${inputClass} resize-y`}
            onChange={(event) => update({ ...item, body: event.target.value })}
            placeholder="Body"
            rows={2}
            value={item.body}
          />
        </>
      )}
    />
  )
}
