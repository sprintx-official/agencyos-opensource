import { useState, useCallback, useEffect } from 'react'
import { isBdEquivalent } from '@agencyos/types'
import { useLocation, useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import type { CalendarEventInfo } from '@agencyos/types'
import {
  fetchCalendarEvent,
  fetchMeeting,
  useCalendarTimeline,
  useDeleteCalendarEvent,
  useJoinScheduledHuddle,
  useToggleCalendarTask,
} from './api'
import { useAuthStore } from '@/shared/lib/auth'
import { WeekView } from './components/week-view'
import { MonthView } from './components/month-view'
import { AgendaView } from './components/agenda-view'
import { ReminderFormDialog } from './components/event-form-dialog'
import { CalendarContextMenu, EmptySlotContextMenu } from './components/calendar-context-menu'
import { CalendarAddMenu } from './components/calendar-add-menu'
import { CalendarToolbar } from './components/calendar-toolbar'
import { CalendarCreateDialog, type CalendarCreateSlot } from './components/calendar-create-dialog'
import { CalendarItemDetail } from './components/calendar-item-detail'
import { MeetingFormDialog } from '../meetings/components/meeting-form-dialog'
import { getMeetingDetailPath } from '../meetings/components/meeting-video-navigation'
import { canCreateMeeting } from '../meetings/components/meeting-permissions'
import { useHuddleLobby } from '../calls/hooks/use-huddle'
import {
  getWeekStart,
  getWeekDays,
  getDateRange,
  formatViewTitle,
  SOURCE_FILTER_GROUPS,
} from './utils'
import type { CalendarItem, CalendarView } from './types'
import type { SourceFilterKey } from './utils'
import type { MeetingInfo } from '../meetings/types'

export function Calendar({ embedded }: { embedded?: boolean } = {}) {
  const queryClient = useQueryClient()
  const navigateTo = useNavigate()
  const location = useLocation()
  const user = useAuthStore((s) => s.user)
  const openHuddleLobby = useHuddleLobby()
  const canWrite = user?.role === 'OWNER' || isBdEquivalent(user?.role)
  const canAddMeeting = canCreateMeeting({ role: user?.role })

  const [view, setView] = useState<CalendarView>('week')
  const [currentDate, setCurrentDate] = useState(() => new Date())

  // Week/month grids are dense on phone — force agenda on mobile.
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const handler = (e: MediaQueryListEvent | MediaQueryList) => {
      if (e.matches) setView('agenda')
    }
    handler(mq)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [setView])
  const [assignedTo, setAssignedTo] = useState<'me' | 'all'>('me')
  const [showCompleted, setShowCompleted] = useState(true)
  const [sourceFilters, setSourceFilters] = useState<Record<SourceFilterKey, boolean>>({
    meeting: true,
    deadline: true,
    task: true,
    reminder: true,
    interview: true,
  })

  const [showMeetingForm, setShowMeetingForm] = useState(false)
  const [showReminderForm, setShowReminderForm] = useState(false)
  const [editingReminder, setEditingReminder] = useState<CalendarEventInfo | undefined>(undefined)
  const [editingMeeting, setEditingMeeting] = useState<MeetingInfo | undefined>()
  const [defaultStartTime, setDefaultStartTime] = useState<string | undefined>()
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; item: CalendarItem } | null>(null)
  const [emptyCtxMenu, setEmptyCtxMenu] = useState<{ x: number; y: number; time: Date } | null>(
    null,
  )
  const [createSlot, setCreateSlot] = useState<CalendarCreateSlot | null>(null)
  const [selectedItem, setSelectedItem] = useState<CalendarItem | null>(null)

  const { start, end } = getDateRange(view, currentDate)
  const weekDays = view === 'week' ? getWeekDays(getWeekStart(currentDate)) : []

  const activeSources = Object.entries(sourceFilters)
    .filter(([, v]) => v)
    .flatMap(([k]) => SOURCE_FILTER_GROUPS[k as SourceFilterKey])
    .join(',')

  const { data: items = [], isLoading } = useCalendarTimeline({
    start: start.toISOString(),
    end: end.toISOString(),
    sources: activeSources,
    assignedTo,
    showCompleted,
  })

  const deleteMutation = useDeleteCalendarEvent()
  const toggleTaskMutation = useToggleCalendarTask()
  const joinScheduledHuddleMutation = useJoinScheduledHuddle((data) =>
    openHuddleLobby(data.conversationId, data.huddleId),
  )

  function navigate(delta: number) {
    setCurrentDate((prev) => {
      const d = new Date(prev)
      if (view === 'week') d.setDate(d.getDate() + delta * 7)
      else d.setMonth(d.getMonth() + delta)
      return d
    })
  }

  const handleItemContextMenu = useCallback((e: React.MouseEvent, item: CalendarItem) => {
    setCtxMenu({ x: e.clientX, y: e.clientY, item })
  }, [])

  const handleItemClick = useCallback(
    (item: CalendarItem) => {
      if (item.source === 'meeting') {
        navigateTo(getMeetingDetailPath(item.sourceId))
        return
      }
      if (item.source === 'task') {
        navigateTo(`/tasks/${item.sourceId}`, { state: { backgroundLocation: location } })
        return
      }
      if (
        (item.source === 'deliverable_real_deadline' ||
          item.source === 'deliverable_internal_deadline') &&
        hasDeliverableProject(item)
      ) {
        navigateTo(`/projects/${item.projectId}/deliverables/${item.sourceId}`)
        return
      }
      setSelectedItem(item)
    },
    [location, navigateTo],
  )

  const handleEmptySlotContextMenu = useCallback((e: React.MouseEvent, time: Date) => {
    setEmptyCtxMenu({ x: e.clientX, y: e.clientY, time })
  }, [])

  function openMeetingForm() {
    setShowMeetingForm(true)
  }
  function openReminderForm(startTime?: Date) {
    setEditingReminder(undefined)
    setDefaultStartTime(startTime?.toISOString())
    setShowReminderForm(true)
  }
  function toggleSourceFilter(key: SourceFilterKey) {
    setSourceFilters((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  function editCalendarItem(item: CalendarItem) {
    if (item.source === 'meeting' && item.scheduleId) {
      setSelectedItem(null)
      navigateTo(getMeetingDetailPath(item.sourceId))
      return
    }
    const isEvent = item.source === 'reminder' || item.source === 'time_block'
    const request = isEvent
      ? fetchCalendarEvent(item.sourceId).then((event) => {
          setEditingReminder(event)
          setShowReminderForm(true)
        })
      : fetchMeeting(item.sourceId).then((meeting) => {
          setEditingMeeting(meeting)
          setShowMeetingForm(true)
        })
    request.catch((err: unknown) => {
      const fallback = item.source === 'meeting' ? 'Failed to load meeting' : 'Failed to load event'
      toast.error(extractErrorMessage(err, fallback))
    })
    setSelectedItem(null)
  }

  const viewTitle = formatViewTitle(view, currentDate, weekDays)

  return (
    <div
      className={
        embedded
          ? 'flex flex-1 flex-col min-h-0 min-w-0 px-5 py-4'
          : 'flex flex-col h-full px-4 py-4 sm:px-6 sm:py-6 md:px-8 md:py-8'
      }
    >
      <div className="flex items-center justify-between mb-4">
        {!embedded && (
          <h1
            className="text-2xl md:text-3xl text-ink leading-tight"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Calendar
          </h1>
        )}
        <div className={embedded ? 'ml-auto' : ''}>
          <CalendarAddMenu
            canAddMeeting={canAddMeeting}
            canAddReminder={canWrite}
            onAddMeeting={() => openMeetingForm()}
            onAddReminder={() => openReminderForm()}
          />
        </div>
      </div>

      <CalendarToolbar
        view={view}
        onViewChange={setView}
        viewTitle={viewTitle}
        onNavigate={navigate}
        onToday={() => setCurrentDate(new Date())}
        sourceFilters={sourceFilters}
        onToggleSourceFilter={toggleSourceFilter}
        assignedTo={assignedTo}
        onToggleAssignedTo={() => setAssignedTo((p) => (p === 'me' ? 'all' : 'me'))}
        showCompleted={showCompleted}
        onToggleShowCompleted={() => setShowCompleted((p) => !p)}
      />

      {isLoading ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin h-8 w-8 border-2 border-accent border-t-transparent rounded-full" />
        </div>
      ) : view === 'week' ? (
        <WeekView
          weekDays={weekDays}
          items={items}
          onItemClick={handleItemClick}
          onContextMenu={handleItemContextMenu}
          onEmptySlotContextMenu={handleEmptySlotContextMenu}
          onEmptySlotClick={
            canWrite ? (time) => setCreateSlot({ startTime: time.toISOString() }) : undefined
          }
        />
      ) : view === 'month' ? (
        <MonthView
          currentDate={currentDate}
          items={items}
          onItemClick={handleItemClick}
          onContextMenu={handleItemContextMenu}
          onDayClick={(date: Date) => {
            setCurrentDate(date)
            setView('week')
          }}
        />
      ) : (
        <AgendaView
          items={items}
          onItemClick={handleItemClick}
          onContextMenu={handleItemContextMenu}
        />
      )}

      {ctxMenu && (
        <CalendarContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          item={ctxMenu.item}
          onClose={() => setCtxMenu(null)}
          onEdit={() => editCalendarItem(ctxMenu.item)}
          onDelete={() => {
            if (ctxMenu.item.source === 'reminder' || ctxMenu.item.source === 'time_block')
              deleteMutation.mutate(ctxMenu.item.sourceId)
            setCtxMenu(null)
          }}
          onToggleComplete={
            ctxMenu.item.source === 'task'
              ? () =>
                  toggleTaskMutation.mutate({
                    taskId: ctxMenu.item.sourceId,
                    isCompleted: ctxMenu.item.isCompleted,
                  })
              : undefined
          }
          onCopyLink={() => toast.success('Link copied')}
          onJoinScheduledHuddle={() => joinScheduledHuddleMutation.mutate(ctxMenu.item.sourceId)}
          isJoiningScheduledHuddle={joinScheduledHuddleMutation.isPending}
        />
      )}

      <CalendarItemDetail
        item={selectedItem}
        canWrite={canWrite}
        isJoining={joinScheduledHuddleMutation.isPending}
        onClose={() => setSelectedItem(null)}
        onEdit={editCalendarItem}
        onDelete={(item) => deleteMutation.mutate(item.sourceId)}
        onToggleTask={(item) =>
          toggleTaskMutation.mutate({
            taskId: item.sourceId,
            isCompleted: item.isCompleted,
          })
        }
        onJoinScheduledHuddle={(item) => joinScheduledHuddleMutation.mutate(item.sourceId)}
      />
      {emptyCtxMenu && (
        <EmptySlotContextMenu
          x={emptyCtxMenu.x}
          y={emptyCtxMenu.y}
          onClose={() => setEmptyCtxMenu(null)}
          onNewMeeting={() => setCreateSlot({ startTime: emptyCtxMenu.time.toISOString() })}
          onNewReminder={() => openReminderForm(emptyCtxMenu.time)}
        />
      )}

      <MeetingFormDialog
        open={showMeetingForm}
        onClose={() => {
          setShowMeetingForm(false)
          setEditingMeeting(undefined)
          queryClient.invalidateQueries({ queryKey: ['calendar-timeline'] })
        }}
        meeting={editingMeeting}
      />
      <ReminderFormDialog
        open={showReminderForm}
        onClose={() => {
          setShowReminderForm(false)
          setEditingReminder(undefined)
          setDefaultStartTime(undefined)
        }}
        event={editingReminder}
        defaultStartTime={defaultStartTime}
      />

      {createSlot && (
        <CalendarCreateDialog
          slot={createSlot}
          onClose={() => {
            setCreateSlot(null)
            queryClient.invalidateQueries({ queryKey: ['calendar-timeline'] })
          }}
        />
      )}
    </div>
  )
}

function hasDeliverableProject(item: CalendarItem): item is CalendarItem & { projectId: string } {
  return typeof (item as CalendarItem & { projectId?: unknown }).projectId === 'string'
}
