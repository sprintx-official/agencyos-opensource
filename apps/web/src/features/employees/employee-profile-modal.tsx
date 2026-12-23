import { useId, useRef, useState, type KeyboardEvent } from 'react'
import {
  CalendarDays,
  CalendarOff,
  FolderLock,
  LayoutGrid,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { UserAvatar } from '@/shared/components/user-avatar'
import { Modal } from '@/shared/components/modal'
import { ENTITY_DETAIL_OVERLAY_CLASS } from '@/shared/components/entity-detail-shell'
import { useActiveUsers } from './api/active-users'
import { useEmployees } from './api/employees'
import { EmployeeDetail } from './components/employee-detail'
import { EmployeeAttendanceTab } from './components/employee-attendance-tab'
import { EmployeeDocumentsTab } from './components/employee-documents-tab'
import { EmployeeLeaveTab } from './components/employee-leave-tab'
import { employeeProfileTab, EMPLOYEE_PROFILE_TABS } from './lib/employee-profile-tabs'
import { EMPLOYMENT_STATUS_OPTIONS } from './lib/employment-options'
import type { EmployeeRecord, EmployeeUserOption } from './types'

type ProfileState = 'loading' | 'missing' | 'ready'
type ProfileTab = ReturnType<typeof employeeProfileTab>

const tabIcons = {
  overview: LayoutGrid,
  attendance: CalendarDays,
  leave: CalendarOff,
  documents: FolderLock,
}

const statusTone: Record<EmployeeRecord['employmentStatus'], string> = {
  ACTIVE: 'bg-tag-green text-tag-green-text',
  ON_LEAVE: 'bg-tag-amber text-tag-amber-text',
  RESIGNED: 'bg-warm text-muted',
  TERMINATED: 'bg-tag-red text-tag-red-text',
}

export function EmployeeProfileModal() {
  const { employeeId } = useParams<{ employeeId: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [fullScreen, setFullScreen] = useState(false)
  const tab = employeeProfileTab(searchParams.get('tab'))
  const employees = useEmployees()
  const employee = employees.data?.find((record) => record.id === employeeId)
  const users = useActiveUsers<EmployeeUserOption>(!!employee && tab === 'overview')
  const hasBackground = Boolean(
    (location.state as { backgroundLocation?: unknown } | null)?.backgroundLocation,
  )
  const state: ProfileState = employees.isLoading ? 'loading' : employee ? 'ready' : 'missing'
  const close = () => {
    if (hasBackground) navigate(-1)
    else navigate('/employees')
  }
  const content = (
    <ProfileContent
      employee={employee}
      employeeUserIds={new Set((employees.data ?? []).map((record) => record.userId))}
      users={users.data ?? []}
      state={state}
      tab={tab}
      onTabChange={(nextTab) =>
        setSearchParams(nextTab === 'overview' ? {} : { tab: nextTab }, {
          replace: true,
          state: location.state,
        })
      }
      onClose={close}
      fullScreen={fullScreen}
      onToggleFullScreen={() => setFullScreen((value) => !value)}
    />
  )

  return (
    <Modal
      open
      onClose={close}
      className={`${ENTITY_DETAIL_OVERLAY_CLASS} ${fullScreen ? 'sm:p-0!' : ''}`}
    >
      <div
        className={`flex h-dvh w-full flex-col overflow-hidden bg-surface shadow-xl ${
          fullScreen
            ? ''
            : 'sm:h-[min(85dvh,780px)] sm:w-[min(1080px,calc(100vw-48px))] sm:rounded-2xl'
        }`}
      >
        {content}
      </div>
    </Modal>
  )
}

function ProfileContent({
  employee,
  employeeUserIds,
  users,
  state,
  tab,
  onTabChange,
  onClose,
  fullScreen,
  onToggleFullScreen,
}: {
  employee?: EmployeeRecord
  employeeUserIds: Set<string>
  users: EmployeeUserOption[]
  state: ProfileState
  tab: ProfileTab
  onTabChange: (tab: ProfileTab) => void
  onClose: () => void
  fullScreen: boolean
  onToggleFullScreen: () => void
}) {
  const tabsId = useId()
  const scrollRef = useRef<HTMLDivElement>(null)
  if (state !== 'ready' || !employee) {
    return (
      <section className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-xl border border-border bg-white p-6">
        {state === 'loading' ? (
          <div className="size-6 animate-spin rounded-full border-2 border-border border-t-accent" />
        ) : (
          <p className="text-sm text-muted">Employee not found</p>
        )}
        <button type="button" onClick={onClose} className="text-sm text-ink underline">
          Back to employees
        </button>
      </section>
    )
  }

  const editableUsers = [
    employee.user,
    ...users.filter(
      (user) =>
        user.id !== employee.userId && !employeeUserIds.has(user.id) && user.role !== 'CLIENT',
    ),
  ]

  const { user, employmentStatus } = employee
  const name = `${user.firstName} ${user.lastName}`
  const previewLabel = fullScreen ? 'Exit full screen preview' : 'Full screen preview'
  const PreviewIcon = fullScreen ? Minimize2 : Maximize2
  const statusLabel = EMPLOYMENT_STATUS_OPTIONS.find(
    ({ value }) => value === employmentStatus,
  )?.label

  function selectTab(next: ProfileTab) {
    if (next === tab) return
    if (scrollRef.current) scrollRef.current.scrollTop = 0
    onTabChange(next)
  }

  function moveTab(event: KeyboardEvent<HTMLDivElement>) {
    const current = EMPLOYEE_PROFILE_TABS.indexOf(tab)
    const count = EMPLOYEE_PROFILE_TABS.length
    let index: number
    switch (event.key) {
      case 'ArrowRight':
        index = (current + 1) % count
        break
      case 'ArrowLeft':
        index = (current - 1 + count) % count
        break
      case 'Home':
        index = 0
        break
      case 'End':
        index = count - 1
        break
      default:
        return
    }

    const next = EMPLOYEE_PROFILE_TABS[index]
    event.preventDefault()
    selectTab(next)
    document.getElementById(`${tabsId}-${next}`)?.focus()
  }

  return (
    <>
      <div className="shrink-0 border-b border-border bg-panel">
        <header className="flex items-start justify-between gap-3 px-4 py-5 sm:gap-6 sm:px-7 sm:py-6">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <UserAvatar
              key={user.avatarUrl ?? user.id}
              name={name}
              src={user.avatarUrl}
              size="xl"
              className="rounded-2xl border border-border sm:size-20 sm:text-2xl"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h1 className="break-words text-xl font-semibold tracking-tight text-ink sm:text-3xl">
                  {name}
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${statusTone[employmentStatus]}`}
                >
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                  {statusLabel}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                {user.designation && <span className="font-medium">{user.designation}</span>}
                {user.designation && <span aria-hidden="true">·</span>}
                <span className="break-all">{employee.employeeCode}</span>
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onToggleFullScreen}
              aria-label={previewLabel}
              title={previewLabel}
              className="hidden size-10 items-center justify-center rounded-lg text-muted hover:bg-warm hover:text-ink focus-visible:outline-2 focus-visible:outline-accent sm:inline-flex"
            >
              <PreviewIcon aria-hidden="true" className="size-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close employee profile"
              title="Close employee profile"
              className="inline-flex size-10 items-center justify-center rounded-lg text-muted hover:bg-warm hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
        </header>

        <div
          role="tablist"
          aria-label="Employee profile"
          onKeyDown={moveTab}
          className="flex gap-1 overflow-x-auto px-2 sm:gap-2 sm:px-7"
        >
          {EMPLOYEE_PROFILE_TABS.map((item) => {
            const Icon = tabIcons[item]
            const selected = tab === item
            return (
              <button
                key={item}
                id={`${tabsId}-${item}`}
                type="button"
                role="tab"
                tabIndex={selected ? 0 : -1}
                aria-selected={selected}
                aria-controls={`${tabsId}-${item}-panel`}
                onClick={() => selectTab(item)}
                className={`inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-t-lg border-b-2 px-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:px-4 ${
                  selected
                    ? 'border-accent bg-surface text-ink'
                    : 'border-transparent text-muted hover:bg-surface hover:text-ink'
                }`}
              >
                <Icon aria-hidden="true" className="hidden size-4 sm:block" />
                {item[0].toUpperCase() + item.slice(1)}
              </button>
            )
          })}
        </div>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {EMPLOYEE_PROFILE_TABS.filter((item) => item !== tab).map((item) => (
          <div
            key={item}
            id={`${tabsId}-${item}-panel`}
            role="tabpanel"
            aria-labelledby={`${tabsId}-${item}`}
            hidden
          />
        ))}
        <div
          id={`${tabsId}-${tab}-panel`}
          role="tabpanel"
          aria-labelledby={`${tabsId}-${tab}`}
          tabIndex={0}
          className="p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:px-7 sm:py-6"
        >
          {tab === 'overview' && <EmployeeDetail employee={employee} users={editableUsers} />}
          {tab === 'attendance' && <EmployeeAttendanceTab userId={employee.userId} />}
          {tab === 'documents' && (
            <EmployeeDocumentsTab key={employee.id} employeeId={employee.id} />
          )}
          {tab === 'leave' && (
            <EmployeeLeaveTab
              userId={employee.userId}
              onSetJoiningDate={employee.joiningDate ? undefined : () => selectTab('overview')}
            />
          )}
        </div>
      </div>
    </>
  )
}
