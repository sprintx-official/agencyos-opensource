import { useRef, useState, useCallback, useEffect } from 'react'
import { createPortal } from 'react-dom'
import {
  Minimize2,
  Maximize2,
  Users,
  MessageSquare,
  StickyNote,
  Wifi,
  LayoutGrid,
  UserSquare2,
} from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { useHuddleStore } from '../store/huddle-store'
import { useHuddle, getScreenShareIdentity } from '../hooks/use-huddle'
import { ParticipantVideo, ScreenShareView } from './huddle-video'
import { HuddleControls } from './huddle-controls'
import { HuddleSettingsPopover } from './huddle-settings-popover'
import { HuddleThreadPopover } from './huddle-thread-popover'
import { HuddleGhostTile } from './huddle-ghost-tile'
import { HuddleParticipantTile } from './huddle-participant-tile'
import { HuddleMeetingWorkspace } from './huddle-meeting-workspace'
import { HuddlePeopleRail } from './huddle-people-rail'
import { HuddleSpeakerView } from './huddle-speaker-view'
import { getStoredHuddleViewMode, setStoredHuddleViewMode } from '../lib/huddle-preferences'
import type { HuddleViewMode } from '../lib/huddle-stage'
import { ElapsedTimer, RecBanner } from './huddle-timers'
import { useHuddleGhosts } from '../hooks/use-huddle-ghosts'
import { useRecordingStartedAt } from '../hooks/use-recording-started-at'
import { getHuddleConnectionDisplay } from '../lib/huddle-reconnect'
import { getHuddleStartedAtMs } from '../lib/huddle-time'
import { getHuddleGridLayout } from '../lib/huddle-grid-layout'
import { selectHuddleRailTab, type HuddleRailTab } from '../lib/huddle-rail-state'

export function HuddleExpandedDock({ container }: { container?: HTMLElement } = {}) {
  const active = useHuddleStore((s) => s.active)
  const setExpanded = useHuddleStore((s) => s.setExpanded)
  const recording = useHuddleStore((s) => s.recording)
  const pinnedParticipants = useHuddleStore((s) => s.pinnedParticipants)
  const { participants, activeSpeakerId, isAdmin } = useHuddle()
  const ghosts = useHuddleGhosts()

  useHuddleStore((s) => s.mediaEpoch)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [railTab, setRailTab] = useState<HuddleRailTab | null>(null)
  const [viewMode, setViewMode] = useState<HuddleViewMode>(getStoredHuddleViewMode)
  const [fallbackStartedAt] = useState(() => Date.now())
  const recStartedAt = useRecordingStartedAt()

  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const dragOffset = useRef<{ dx: number; dy: number } | null>(null)
  const dockRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const toggleFullscreen = useCallback(() => {
    const panel = panelRef.current
    if (!panel) return
    const doc = panel.ownerDocument
    if (doc.fullscreenElement) {
      void doc.exitFullscreen()
    } else {
      void panel.requestFullscreen().catch(() => {})
    }
  }, [])

  const toggleViewMode = useCallback(() => {
    setViewMode((current) => {
      const next = current === 'speaker' ? 'grid' : 'speaker'
      setStoredHuddleViewMode(next)
      return next
    })
  }, [])

  const toggleRail = useCallback((tab: HuddleRailTab) => {
    setRailTab((current) => selectHuddleRailTab(current, tab))
  }, [])

  useEffect(() => {
    const panel = panelRef.current
    const doc = panel?.ownerDocument
    if (!doc) return
    const onChange = () => setIsFullscreen(!!doc.fullscreenElement)
    doc.addEventListener('fullscreenchange', onChange)
    return () => doc.removeEventListener('fullscreenchange', onChange)
  }, [])

  const onPointerDownHandle = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!dockRef.current) return
    const rect = dockRef.current.getBoundingClientRect()
    dragOffset.current = { dx: e.clientX - rect.left, dy: e.clientY - rect.top }
    dockRef.current.setPointerCapture(e.pointerId)
  }, [])

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragOffset.current) return
    setDrag({ x: e.clientX - dragOffset.current.dx, y: e.clientY - dragOffset.current.dy })
  }, [])

  const onPointerUp = useCallback(() => {
    dragOffset.current = null
  }, [])

  if (!active) return null

  const windowed = !!container
  const startedAt = getHuddleStartedAtMs(active.startedAt, fallbackStartedAt)

  const posStyle = drag
    ? { left: drag.x, top: drag.y }
    : { left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }

  const isRecording = recording.status === 'recording'
  const connectionDisplay = getHuddleConnectionDisplay(active.status)
  const connectionDotClass = {
    live: 'bg-red-500',
    reconnecting: 'bg-amber-400',
    connecting: 'bg-sky-400',
    ended: 'bg-red-500',
  }[connectionDisplay.tone]

  const sorted = [...participants].sort((a, b) => {
    const aPin = pinnedParticipants.has(a.identity) ? -1 : 0
    const bPin = pinnedParticipants.has(b.identity) ? -1 : 0
    return aPin - bPin
  })

  const count = participants.length + ghosts.length
  const gridLayout = getHuddleGridLayout(count)
  const screenIdentity = getScreenShareIdentity()

  return createPortal(
    <div
      data-modal-independent
      ref={dockRef}
      onPointerMove={windowed ? undefined : onPointerMove}
      onPointerUp={windowed ? undefined : onPointerUp}
      style={
        windowed
          ? { position: 'fixed', inset: 0, zIndex: 9999 }
          : {
              position: 'fixed',
              zIndex: 9999,
              width: 'min(1100px, 92vw)',
              height: 'min(760px, 88vh)',
              ...posStyle,
            }
      }
      className="select-none"
    >
      <div
        ref={panelRef}
        className={cn(
          'h-full flex flex-col bg-[#18181b]/95 backdrop-blur-xl overflow-hidden',
          isFullscreen
            ? 'rounded-none'
            : windowed
              ? ''
              : 'rounded-2xl border border-white/[0.08] shadow-[0_16px_60px_rgba(0,0,0,0.6)]',
        )}
      >
        <div
          onPointerDown={windowed ? undefined : onPointerDownHandle}
          className={cn(
            'flex items-center justify-between px-4 py-2.5 border-b border-white/[0.06] shrink-0',
            windowed ? '' : 'cursor-grab active:cursor-grabbing',
          )}
        >
          <div className="flex items-center gap-2">
            {isRecording && recStartedAt !== null ? (
              <RecBanner startedAt={recStartedAt} />
            ) : (
              <>
                <span className="relative flex h-2 w-2">
                  {connectionDisplay.pulsing && (
                    <span
                      className={cn(
                        'absolute inline-flex h-full w-full animate-ping rounded-full opacity-60',
                        connectionDotClass,
                      )}
                    />
                  )}
                  <span
                    className={cn('relative inline-flex h-2 w-2 rounded-full', connectionDotClass)}
                  />
                </span>
                <span className="text-xs font-medium text-white/70">{connectionDisplay.label}</span>
              </>
            )}
            <ElapsedTimer since={startedAt} />
            {!screenIdentity && (
              <button
                onClick={toggleViewMode}
                className="flex items-center gap-1 rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-white/60 transition-colors hover:bg-white/10 hover:text-white/85"
                title={viewMode === 'speaker' ? 'Switch to grid view' : 'Switch to speaker view'}
              >
                {viewMode === 'speaker' ? (
                  <UserSquare2 className="h-3 w-3" />
                ) : (
                  <LayoutGrid className="h-3 w-3" />
                )}
                {viewMode === 'speaker' ? 'Speaker view' : gridLayout.label}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            {active.meetingId && (
              <button
                onClick={() => toggleRail('workspace')}
                className={cn(
                  'flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors',
                  railTab === 'workspace'
                    ? 'bg-white/10 text-white'
                    : 'text-white/50 hover:text-white/80 hover:bg-white/[0.06]',
                )}
              >
                <StickyNote className="h-3.5 w-3.5" />
                Workspace
              </button>
            )}
            <button
              onClick={() => toggleRail('thread')}
              className={cn(
                'flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors',
                railTab === 'thread'
                  ? 'bg-white/10 text-white'
                  : 'text-white/50 hover:text-white/80 hover:bg-white/[0.06]',
              )}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Thread
            </button>

            <button
              onClick={() => toggleRail('people')}
              className={cn(
                'flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors',
                railTab === 'people'
                  ? 'bg-white/10 text-white'
                  : 'text-white/50 hover:text-white/80 hover:bg-white/[0.06]',
              )}
            >
              <Users className="h-3.5 w-3.5" />
              {participants.length}
            </button>

            <div className="relative">
              <button
                onClick={() => setSettingsOpen((v) => !v)}
                className="p-1.5 rounded-md text-white/40 hover:text-white/80 hover:bg-white/[0.06] transition-colors"
                title="Settings"
              >
                <Wifi className="h-3.5 w-3.5" />
              </button>

              {settingsOpen && (
                <HuddleSettingsPopover open={settingsOpen} onClose={() => setSettingsOpen(false)} />
              )}
            </div>

            <button
              onClick={toggleFullscreen}
              className="p-1.5 rounded-md text-white/40 hover:text-white/80 hover:bg-white/[0.06] transition-colors"
              title={isFullscreen ? 'Exit full screen' : 'Full screen'}
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </button>

            {!windowed && (
              <button
                onClick={() => setExpanded(false)}
                className="p-1.5 rounded-md text-white/40 hover:text-white/80 hover:bg-white/[0.06] transition-colors"
                title="Collapse"
              >
                <Minimize2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {screenIdentity ? (
            <div className="flex-1 flex flex-col gap-2 p-3 overflow-hidden">
              <div className="flex-1 min-h-0 rounded-xl overflow-hidden bg-black">
                <ScreenShareView identity={screenIdentity} />
              </div>
              <div className="flex gap-2 h-20 shrink-0 overflow-x-auto">
                {sorted.map((p) => (
                  <div
                    key={p.identity}
                    className={cn(
                      'relative aspect-video h-full shrink-0 rounded-lg overflow-hidden bg-zinc-800/80',
                      p.identity === activeSpeakerId && 'ring-2 ring-emerald-400',
                    )}
                  >
                    <ParticipantVideo
                      identity={p.identity}
                      name={p.name}
                      avatarSize="w-9 h-9 text-xs"
                      camOn={p.camOn}
                    />
                  </div>
                ))}
                {ghosts.map((g) => (
                  <div key={g.userId} className="relative aspect-video h-full shrink-0">
                    <HuddleGhostTile name={g.name} avatarUrl={g.avatarUrl} status={g.status} />
                  </div>
                ))}
              </div>
            </div>
          ) : viewMode === 'speaker' && active.huddleId ? (
            <HuddleSpeakerView
              participants={sorted}
              ghosts={ghosts}
              activeSpeakerId={activeSpeakerId}
              pinnedParticipants={pinnedParticipants}
              isAdmin={isAdmin}
              huddleId={active.huddleId}
            />
          ) : (
            <div className="min-h-0 flex-1 overflow-hidden p-1">
              <div
                className="grid h-full min-h-0 w-full gap-1"
                style={{
                  gridTemplateColumns: `repeat(${gridLayout.columns}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${gridLayout.rows}, minmax(0, 1fr))`,
                }}
              >
                {sorted.map((p) => (
                  <div key={p.identity} className="min-h-0 min-w-0">
                    <HuddleParticipantTile
                      participant={p}
                      isActive={p.identity === activeSpeakerId}
                      isPinned={pinnedParticipants.has(p.identity)}
                      isAdmin={isAdmin}
                      huddleId={active.huddleId}
                    />
                  </div>
                ))}
                {ghosts.map((g) => (
                  <div key={g.userId} className="min-h-0 min-w-0">
                    <HuddleGhostTile name={g.name} avatarUrl={g.avatarUrl} status={g.status} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {railTab === 'people' && active.huddleId && (
            <HuddlePeopleRail huddleId={active.huddleId} participants={participants} />
          )}

          {railTab === 'thread' && active.huddleId && (
            <div className="w-72 border-l border-white/[0.06] shrink-0">
              <HuddleThreadPopover
                huddleId={active.huddleId}
                conversationId={active.conversationId}
                onClose={() => setRailTab(null)}
              />
            </div>
          )}
          {railTab === 'workspace' && active.meetingId && (
            <HuddleMeetingWorkspace meetingId={active.meetingId} open />
          )}
        </div>

        <div className="flex shrink-0 items-center justify-center border-t border-white/[0.06] bg-gradient-to-t from-black/30 to-transparent px-4 py-3">
          <HuddleControls showExpand={false} />
        </div>
      </div>
    </div>,
    container ?? document.body,
  )
}
