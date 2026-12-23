export type PipelineView = 'kanban' | 'list'

interface Props {
  value: PipelineView
  onChange: (view: PipelineView) => void
}

export function ViewToggle({ value, onChange }: Props) {
  return (
    <div className="inline-flex items-center rounded-lg border border-border bg-white p-0.5">
      <button
        type="button"
        onClick={() => onChange('kanban')}
        className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
          value === 'kanban' ? 'bg-ink text-white' : 'text-muted hover:text-ink'
        }`}
      >
        Kanban
      </button>
      <button
        type="button"
        onClick={() => onChange('list')}
        className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
          value === 'list' ? 'bg-ink text-white' : 'text-muted hover:text-ink'
        }`}
      >
        List
      </button>
    </div>
  )
}
