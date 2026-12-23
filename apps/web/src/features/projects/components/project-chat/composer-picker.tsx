import { useState, useEffect, useMemo } from 'react'
import { Square, CheckSquare } from 'lucide-react'
import type { ChatUser } from '@/shared/lib/chat-store'
import { GHAZI_USER_ID } from '@/features/projects/ghazi'
import { useAuthStore } from '@/shared/lib/auth'
import { UserAvatar } from '@/shared/components/user-avatar'
import { chatUserName } from './chat-user-name'
import {
  useFilesPicker,
  useDocsPicker,
  useBlockersPicker,
  useTasksPicker,
  type PickerFile,
  type PickerDoc,
  type PickerBlocker,
  type PickerTask,
} from './use-picker-data'

export type PickerTab = 'people' | 'files' | 'docs' | 'blockers' | 'tasks'
const PICKER_TABS: PickerTab[] = ['people', 'tasks', 'blockers', 'docs', 'files']

interface PickerPeopleItem {
  type: 'people'
  user: ChatUser
  isOnline?: boolean
}
interface PickerFileItem {
  type: 'files'
  file: PickerFile
}
interface PickerDocItem {
  type: 'docs'
  doc: PickerDoc
}
interface PickerBlockerItem {
  type: 'blockers'
  blocker: PickerBlocker
}
interface PickerTaskItem {
  type: 'tasks'
  task: PickerTask
}
interface PickerSpecialItem {
  type: 'special'
  id: '__everyone__' | '__here__'
  label: string
  subtitle: string
}
export type PickerItem =
  | PickerPeopleItem
  | PickerFileItem
  | PickerDocItem
  | PickerSpecialItem
  | PickerBlockerItem
  | PickerTaskItem

const SPECIAL_MENTIONS: PickerSpecialItem[] = [
  {
    type: 'special',
    id: '__everyone__',
    label: '@everyone',
    subtitle: 'Notify all members of this conversation',
  },
  {
    type: 'special',
    id: '__here__',
    label: '@here',
    subtitle: 'Notify members who are online right now',
  },
]

interface ComposerPickerProps {
  projectId?: string
  members: Array<{ user: ChatUser; isOnline?: boolean }>
  tab: PickerTab
  query: string
  onTabChange: (tab: PickerTab) => void
  onSelect: (item: PickerItem) => void
  onClose: () => void
  variant?: 'dropdown' | 'modal'
  isDm?: boolean
  tabs?: PickerTab[]
}

export function ComposerPicker(props: ComposerPickerProps) {
  const {
    projectId,
    members,
    tab,
    query,
    onTabChange,
    onSelect,
    variant = 'dropdown',
    isDm,
    tabs = PICKER_TABS,
  } = props
  // Files default to project-scoped (chat uploads are always project-linked).
  // Docs default to all-accessible because most docs in this app aren't project-scoped.
  // Blockers/Tasks default to project-scoped, but a DM has no project so they're always all-projects there.
  const [allFiles, setAllFiles] = useState(false)
  const [allDocs, setAllDocs] = useState(true)
  const [allBlockers, setAllBlockers] = useState(false)
  const [allTasks, setAllTasks] = useState(false)
  const blockersAllProjects = !projectId || allBlockers
  const tasksAllProjects = !projectId || allTasks
  const allProjects =
    tab === 'files'
      ? allFiles
      : tab === 'docs'
        ? allDocs
        : tab === 'tasks'
          ? tasksAllProjects
          : blockersAllProjects
  const [activeIndex, setActiveIndex] = useState(0)

  const filesQuery = useFilesPicker({
    projectId: projectId ?? '',
    query,
    allProjects: allFiles,
    enabled: tab === 'files' && !!projectId,
  })
  const docsQuery = useDocsPicker({
    projectId: projectId ?? '',
    query,
    allAccessible: allDocs,
    enabled: tab === 'docs' && (allDocs || !!projectId),
  })
  const blockersQuery = useBlockersPicker({
    projectId: projectId ?? '',
    query,
    allProjects: blockersAllProjects,
    enabled: tab === 'blockers',
  })
  const tasksQuery = useTasksPicker({
    projectId: projectId ?? '',
    query,
    allProjects: tasksAllProjects,
    enabled: tab === 'tasks',
  })

  const currentUserId = useAuthStore((state) => state.user?.id)
  const items = useMemo((): PickerItem[] => {
    const q = query.toLowerCase()
    if (tab === 'people') {
      const specials = isDm ? [] : SPECIAL_MENTIONS.filter((s) => s.label.toLowerCase().includes(q))
      const people = members
        .filter(
          (m) => m.user.id !== currentUserId && chatUserName(m.user).toLowerCase().includes(q),
        )
        .map((m): PickerPeopleItem => ({ type: 'people', user: m.user, isOnline: m.isOnline }))
      if (!q) return [...specials, ...people]
      const rank = (item: PickerPeopleItem) => {
        const name = chatUserName(item.user).toLowerCase()
        if (name.startsWith(q)) return 0
        if (name.split(/\s+/).some((part) => part.startsWith(q))) return 1
        return 2
      }
      people.sort((a, b) => rank(a) - rank(b))
      return [...people, ...specials]
    }
    if (tab === 'files') return (filesQuery.data ?? []).map((f) => ({ type: 'files', file: f }))
    if (tab === 'docs') return (docsQuery.data ?? []).map((d) => ({ type: 'docs', doc: d }))
    if (tab === 'tasks') return (tasksQuery.data ?? []).map((t) => ({ type: 'tasks', task: t }))
    return (blockersQuery.data ?? []).map((b) => ({ type: 'blockers', blocker: b }))
  }, [
    tab,
    query,
    isDm,
    members,
    currentUserId,
    filesQuery.data,
    docsQuery.data,
    tasksQuery.data,
    blockersQuery.data,
  ])

  useEffect(() => setActiveIndex(0), [tab, query, allProjects])

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (items.length === 0) return
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex((i) => (i + 1) % items.length)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex((i) => (i - 1 + items.length) % items.length)
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault()
        onSelect(items[activeIndex])
      } else if (e.key === 'Escape') {
        e.preventDefault()
        props.onClose()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [items, activeIndex, tab, onSelect, props])

  return (
    <div
      className={
        variant === 'dropdown'
          ? 'absolute bottom-full left-4 right-4 mb-2 bg-white border border-border rounded-lg shadow-lg z-50 overflow-hidden'
          : 'bg-white border border-border rounded-lg overflow-hidden'
      }
    >
      <div className="flex border-b border-border text-[12px]">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            className={`px-3 py-2 border-b-2 transition-colors ${
              tab === t ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
            onClick={() => onTabChange(t)}
          >
            {t === 'people'
              ? 'People'
              : t === 'files'
                ? 'Files'
                : t === 'docs'
                  ? 'Docs'
                  : t === 'blockers'
                    ? 'Blockers'
                    : 'Tasks'}
          </button>
        ))}
      </div>

      <div className="max-h-72 overflow-y-auto">
        {tab !== 'people' &&
          (filesQuery.isLoading ||
            docsQuery.isLoading ||
            blockersQuery.isLoading ||
            tasksQuery.isLoading) && <div className="p-3 text-[12px] text-muted">Loading…</div>}
        {items.length === 0 &&
          !filesQuery.isLoading &&
          !docsQuery.isLoading &&
          !blockersQuery.isLoading &&
          !tasksQuery.isLoading && (
            <div className="p-3 text-[12px] text-muted">
              {(tab === 'files' || tab === 'docs' || tab === 'blockers' || tab === 'tasks') &&
              !allProjects
                ? `No ${tab} in this project. Toggle below to search across all projects.`
                : tab === 'blockers'
                  ? 'No blockers found'
                  : tab === 'tasks'
                    ? 'No tasks found'
                    : 'No results'}
            </div>
          )}
        {items.map((item, idx) => (
          <button
            key={`${item.type}-${idx}`}
            type="button"
            className={`w-full text-left px-3 py-2 text-[13px] flex items-center gap-2 ${
              idx === activeIndex ? 'bg-surface' : 'hover:bg-surface'
            }`}
            onClick={() => onSelect(item)}
          >
            {item.type === 'special' && (
              <span className="flex flex-col min-w-0">
                <span className="font-medium">{item.label}</span>
                <span className="text-[11px] text-muted">{item.subtitle}</span>
              </span>
            )}
            {item.type === 'people' && (
              <span className="flex items-center gap-2 min-w-0">
                {item.user.id === GHAZI_USER_ID ? (
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-surface">
                    G
                  </span>
                ) : (
                  <UserAvatar
                    name={chatUserName(item.user)}
                    src={item.user.avatarUrl}
                    size="sm"
                    isOnline={item.isOnline}
                    className="shrink-0"
                  />
                )}
                <span className="truncate">{chatUserName(item.user)}</span>
                {item.user.id === GHAZI_USER_ID && (
                  <span className="rounded bg-warm px-1.5 py-0.5 text-[10px] font-medium text-muted">
                    AI
                  </span>
                )}
              </span>
            )}
            {item.type === 'files' && <span className="truncate">{item.file.fileName}</span>}
            {item.type === 'docs' && <span className="truncate">{item.doc.title}</span>}
            {item.type === 'blockers' && (
              <>
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-red-50 text-red-600 flex-shrink-0">
                  {item.blocker.status === 'IN_PROGRESS'
                    ? 'In progress'
                    : item.blocker.status === 'RESOLVED'
                      ? 'Resolved'
                      : 'Pending'}
                </span>
                <span className="truncate">{item.blocker.title}</span>
                {blockersAllProjects && item.blocker.project && (
                  <span className="text-[11px] text-muted flex-shrink-0">
                    · {item.blocker.project.name}
                  </span>
                )}
              </>
            )}
            {item.type === 'tasks' && (
              <>
                {item.task.status === 'DONE' ? (
                  <CheckSquare className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" aria-hidden />
                ) : (
                  <Square className="w-3.5 h-3.5 text-muted flex-shrink-0" aria-hidden />
                )}
                <span className="truncate">{item.task.title}</span>
                {tasksAllProjects && item.task.project && (
                  <span className="text-[11px] text-muted flex-shrink-0">
                    · {item.task.project.name}
                  </span>
                )}
              </>
            )}
          </button>
        ))}
      </div>

      {(tab === 'files' ||
        tab === 'docs' ||
        (tab === 'blockers' && !!projectId) ||
        (tab === 'tasks' && !!projectId)) && (
        <div className="border-t border-border px-3 py-2 text-[11px] flex items-center gap-2 text-muted">
          <input
            type="checkbox"
            id={`picker-all-${tab}`}
            checked={allProjects}
            onChange={(e) => {
              const v = e.target.checked
              if (tab === 'files') setAllFiles(v)
              else if (tab === 'docs') setAllDocs(v)
              else if (tab === 'tasks') setAllTasks(v)
              else setAllBlockers(v)
            }}
          />
          <label htmlFor={`picker-all-${tab}`}>Show {tab} from all projects</label>
        </div>
      )}
    </div>
  )
}
