import { ProjectSelect } from '@/shared/components/project-select'
import type { DocTagInfo } from '@agencyos/types'
import { useDocAccountOptions, useDocProjects, useDocUsers } from '../hooks/use-doc-lookups'
import { Trigger, Panel, RadioRow, CheckRow, useMenu, toggleValue } from './docs-filter-atoms'

export interface DocsFilter {
  accountId?: string
  projectId?: string
  tagIds?: string[]
  createdById?: string
  isPinned?: boolean
}

export type DocsFilterMenu = 'client' | 'project'

interface DocsFilterBarProps {
  filter: DocsFilter
  setFilter: (patch: Partial<DocsFilter>) => void
  clear: () => void
  tags: DocTagInfo[]
  hiddenMenus?: DocsFilterMenu[]
}

function ClientMenu({
  filter,
  setFilter,
}: {
  filter: DocsFilter
  setFilter: (patch: Partial<DocsFilter>) => void
}) {
  const { open, setOpen, wrapRef } = useMenu()
  const { data: clients = [], isLoading } = useDocAccountOptions()
  const selected = clients.find((c) => c.id === filter.accountId)

  return (
    <div ref={wrapRef} className="relative">
      <Trigger
        label={selected ? `Client · ${selected.name}` : 'Client'}
        active={!!filter.accountId}
        onClick={() => setOpen((v) => !v)}
      />
      {open && (
        <Panel onClose={() => setOpen(false)}>
          <RadioRow
            checked={!filter.accountId}
            label="Any client"
            onSelect={() => {
              setFilter({ accountId: undefined })
              setOpen(false)
            }}
          />
          <div className="border-t border-border my-1" />
          {isLoading && <div className="px-3 py-2 text-xs text-muted">Loading…</div>}
          {!isLoading && clients.length === 0 && (
            <div className="px-3 py-2 text-xs text-muted">No clients</div>
          )}
          {clients.map((c) => (
            <RadioRow
              key={c.id}
              checked={filter.accountId === c.id}
              label={c.name}
              onSelect={() => {
                setFilter({ accountId: c.id })
                setOpen(false)
              }}
            />
          ))}
        </Panel>
      )}
    </div>
  )
}

function ProjectMenu({
  filter,
  setFilter,
}: {
  filter: DocsFilter
  setFilter: (patch: Partial<DocsFilter>) => void
}) {
  const { data: projects = [], isLoading } = useDocProjects()

  return (
    <ProjectSelect
      projects={projects}
      value={filter.projectId ?? ''}
      onChange={(value) => setFilter({ projectId: value || undefined })}
      emptyLabel="Any project"
      placeholder="Project"
      ariaLabel="Filter by project"
      disabled={isLoading}
      className="w-60"
    />
  )
}

function TagsMenu({
  filter,
  setFilter,
  tags,
}: {
  filter: DocsFilter
  setFilter: (patch: Partial<DocsFilter>) => void
  tags: DocTagInfo[]
}) {
  const { open, setOpen, wrapRef } = useMenu()
  const count = filter.tagIds?.length ?? 0
  const selected = new Set(filter.tagIds ?? [])
  return (
    <div ref={wrapRef} className="relative">
      <Trigger label="Tags" count={count} onClick={() => setOpen((v) => !v)} />
      {open && (
        <Panel onClose={() => setOpen(false)}>
          {tags.length === 0 && <div className="px-3 py-2 text-xs text-muted">No tags yet</div>}
          {tags.map((t) => (
            <CheckRow
              key={t.id}
              checked={selected.has(t.id)}
              label={t.name}
              swatch={t.color ?? '#9E9E9E'}
              onToggle={() => setFilter({ tagIds: toggleValue(filter.tagIds, t.id) })}
            />
          ))}
        </Panel>
      )}
    </div>
  )
}

function CreatorMenu({
  filter,
  setFilter,
}: {
  filter: DocsFilter
  setFilter: (patch: Partial<DocsFilter>) => void
}) {
  const { open, setOpen, wrapRef } = useMenu()
  const { data: users = [], isLoading } = useDocUsers(open)
  const selected = users.find((u) => u.id === filter.createdById)

  return (
    <div ref={wrapRef} className="relative">
      <Trigger
        label={selected ? `Created by · ${selected.firstName} ${selected.lastName}` : 'Created by'}
        active={!!filter.createdById}
        onClick={() => setOpen((v) => !v)}
      />
      {open && (
        <Panel onClose={() => setOpen(false)} width="w-72">
          <RadioRow
            checked={!filter.createdById}
            label="Anyone"
            onSelect={() => {
              setFilter({ createdById: undefined })
              setOpen(false)
            }}
          />
          <div className="border-t border-border my-1" />
          {isLoading && <div className="px-3 py-2 text-xs text-muted">Loading…</div>}
          {!isLoading && users.length === 0 && (
            <div className="px-3 py-2 text-xs text-muted">No users</div>
          )}
          {users.map((u) => (
            <RadioRow
              key={u.id}
              checked={filter.createdById === u.id}
              label={`${u.firstName} ${u.lastName}`}
              onSelect={() => {
                setFilter({ createdById: u.id })
                setOpen(false)
              }}
            />
          ))}
        </Panel>
      )}
    </div>
  )
}

function PinnedToggle({
  filter,
  setFilter,
}: {
  filter: DocsFilter
  setFilter: (patch: Partial<DocsFilter>) => void
}) {
  const active = filter.isPinned === true
  return (
    <button
      type="button"
      onClick={() => setFilter({ isPinned: active ? undefined : true })}
      className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border transition-colors ${
        active ? 'bg-ink text-surface border-ink' : 'bg-white border-border text-ink hover:bg-warm'
      }`}
    >
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.75"
      >
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
      Pinned
    </button>
  )
}

export function DocsFilterBar({
  filter,
  setFilter,
  clear,
  tags,
  hiddenMenus = [],
}: DocsFilterBarProps) {
  const showClient = !hiddenMenus.includes('client')
  const showProject = !hiddenMenus.includes('project')
  const isActive =
    (showClient && !!filter.accountId) ||
    (showProject && !!filter.projectId) ||
    !!filter.createdById ||
    !!filter.isPinned ||
    (filter.tagIds?.length ?? 0) > 0

  return (
    <div className="flex flex-wrap items-center gap-2">
      {showClient && <ClientMenu filter={filter} setFilter={setFilter} />}
      {showProject && <ProjectMenu filter={filter} setFilter={setFilter} />}
      <TagsMenu filter={filter} setFilter={setFilter} tags={tags} />
      <CreatorMenu filter={filter} setFilter={setFilter} />
      <PinnedToggle filter={filter} setFilter={setFilter} />
      {isActive && (
        <button
          type="button"
          onClick={clear}
          className="ml-1 text-xs text-muted hover:text-ink underline decoration-dotted"
        >
          Clear
        </button>
      )}
    </div>
  )
}
