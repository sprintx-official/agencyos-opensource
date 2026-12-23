import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router'
import { Maximize2, Mic, MicOff, MonitorUp, PhoneOff, Video, VideoOff } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { UserAvatar } from '@/shared/components/user-avatar'
import { useHuddleStore, type HuddleWindowPresence } from '../store/huddle-store'
import {
  requestHuddleWindowControl,
  requestHuddleWindowFocus,
  type HuddleWindowControlAction,
} from '../lib/huddle-window-presence'
import { getHuddleWindowCardSummary } from '../lib/huddle-window-card-summary'
import { ElapsedTimer } from './huddle-timers'

const EDGE = 16

type Point = { x: number; y: number }

function clampToViewport(point: Point, el: HTMLElement | null): Point {
  const w = el?.offsetWidth ?? 0
  const h = el?.offsetHeight ?? 0
  return {
    x: Math.min(Math.max(point.x, EDGE), window.innerWidth - w - EDGE),
    y: Math.min(Math.max(point.y, EDGE), window.innerHeight - h - EDGE),
  }
}

function useDraggable() {
  const ref = useRef<HTMLDivElement>(null)
  const offset = useRef<Point | null>(null)
  const [pos, setPos] = useState<Point | null>(null)

  useEffect(() => {
    if (!pos) return
    const onResize = () => setPos((p) => (p ? clampToViewport(p, ref.current) : p))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [pos])

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!ref.current || (e.target as HTMLElement).closest('button')) return
    const rect = ref.current.getBoundingClientRect()
    offset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top }
    ref.current.setPointerCapture(e.pointerId)
  }, [])

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!offset.current) return
    const start = offset.current
    setPos(clampToViewport({ x: e.clientX - start.x, y: e.clientY - start.y }, ref.current))
  }, [])

  const onPointerUp = useCallback(() => {
    offset.current = null
  }, [])

  const style: React.CSSProperties = pos ? { left: pos.x, top: pos.y } : { right: 24, bottom: 24 }

  return { ref, style, handlers: { onPointerDown, onPointerMove, onPointerUp } }
}

function CardButton({
  label,
  onClick,
  tone = 'default',
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  tone?: 'default' | 'off' | 'danger'
  disabled?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex h-10 items-center justify-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 disabled:cursor-not-allowed disabled:opacity-40',
        tone === 'danger'
          ? 'w-16 bg-red-600 text-white hover:bg-red-500'
          : tone === 'off'
            ? 'w-10 bg-white text-[#18181b] hover:bg-white/85'
            : 'w-10 bg-white/[0.08] text-white/80 hover:bg-white/15 hover:text-white',
      )}
    >
      {children}
    </button>
  )
}

function HuddleWindowCardBody({ huddleWindow }: { huddleWindow: HuddleWindowPresence }) {
  const navigate = useNavigate()
  const { ref, style, handlers } = useDraggable()
  const [firstSeenAt] = useState(() => Date.now())
  const { conversationId, huddleId, call } = huddleWindow
  const summary = getHuddleWindowCardSummary(call)

  const control = (action: HuddleWindowControlAction) =>
    requestHuddleWindowControl({ conversationId, huddleId, action })
  const openWindow = () => requestHuddleWindowFocus({ conversationId, huddleId })

  return createPortal(
    <div
      data-modal-independent
      ref={ref}
      {...handlers}
      style={{ position: 'fixed', zIndex: 9999, width: 320, ...style }}
      className="cursor-grab select-none rounded-2xl border border-white/[0.08] bg-[#18181b]/95 p-3 shadow-[0_12px_48px_rgba(0,0,0,0.55)] backdrop-blur-xl active:cursor-grabbing"
    >
      <div className="flex items-center gap-3">
        <div className="relative shrink-0">
          <UserAvatar
            name={summary.avatar?.name ?? 'Huddle'}
            src={summary.avatar?.avatarUrl}
            size="lg"
            className={cn(
              'ring-2 ring-offset-2 ring-offset-[#18181b] transition-shadow',
              summary.speaking ? 'ring-emerald-400' : 'ring-transparent',
            )}
          />
        </div>
        <button
          type="button"
          onClick={() => navigate(`/conversations/${conversationId}`)}
          title="Open chat"
          className="min-w-0 flex-1 text-left focus:outline-none"
        >
          <p className="truncate text-sm font-semibold text-white/90">{summary.title}</p>
          <div className="flex items-center gap-1.5 text-xs text-white/50">
            <span className="relative flex h-1.5 w-1.5 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
            </span>
            {summary.status && <span className="truncate">{summary.status}</span>}
            {summary.status && <span>·</span>}
            <ElapsedTimer since={call?.startedAt ?? firstSeenAt} />
          </div>
        </button>
        {call?.screenOn && (
          <span
            title="You are sharing your screen"
            className="flex shrink-0 items-center gap-1 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300"
          >
            <MonitorUp className="h-3 w-3" />
            Sharing
          </span>
        )}
      </div>

      <div className="mt-3 flex items-center gap-2">
        <CardButton
          label={call?.camOn ? 'Turn camera off' : 'Turn camera on'}
          tone={call && !call.camOn ? 'off' : 'default'}
          disabled={!call}
          onClick={() => control('TOGGLE_CAM')}
        >
          {call?.camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
        </CardButton>
        <CardButton
          label={call?.micOn ? 'Mute' : 'Unmute'}
          tone={call && !call.micOn ? 'off' : 'default'}
          disabled={!call}
          onClick={() => control('TOGGLE_MIC')}
        >
          {call?.micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
        </CardButton>
        <div className="flex-1" />
        <CardButton label="Open call window" onClick={openWindow}>
          <Maximize2 className="h-4 w-4" />
        </CardButton>
        <CardButton
          label="Leave huddle"
          tone="danger"
          disabled={!call}
          onClick={() => control('LEAVE')}
        >
          <PhoneOff className="h-4 w-4" />
        </CardButton>
      </div>
    </div>,
    document.body,
  )
}

export function HuddleWindowCard() {
  const huddleWindow = useHuddleStore((s) => s.huddleWindow)
  if (!huddleWindow) return null
  return <HuddleWindowCardBody key={huddleWindow.conversationId} huddleWindow={huddleWindow} />
}
