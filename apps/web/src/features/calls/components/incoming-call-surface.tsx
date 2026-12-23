import { createPortal } from 'react-dom'
import { MessageCircle, PhoneCall, PhoneOff, Users, X } from 'lucide-react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { UserAvatar } from '@/shared/components/user-avatar'
import { closeByTag as closeBrowserNotificationByTag } from '@/shared/lib/browser-notification'
import { declineHuddle } from '../api/huddle-client'
import { cancelIncomingRing, dismissIncomingRing } from '../lib/call-ring'
import { canAcceptIncomingCall } from '../lib/incoming-call-state'
import { useHuddleStore, type IncomingCall, type OpenLobbyBlockReason } from '../store/huddle-store'

const MAX_VISIBLE_CALLS = 3

function toastIdFor(huddleId: string): string {
  return `incoming-call:${huddleId}`
}

function lobbyBlockMessage(reason: OpenLobbyBlockReason): string {
  return reason === 'huddle-window'
    ? 'A huddle is already open in another window'
    : 'Leave your current huddle before joining another'
}

function incomingCallTitle(call: IncomingCall): string {
  return call.meetingId ? call.conversationName : call.startedBy.name
}

function incomingCallSubtitle(call: IncomingCall): string {
  return call.meetingId ? 'Someone is waiting in the lobby. Join...' : call.conversationName
}

function acceptIncomingCall(call: IncomingCall): void {
  const state = useHuddleStore.getState()
  const opened = state.tryAcceptIncomingCall({
    conversationId: call.conversationId,
    huddleId: call.huddleId,
  })
  if (!opened.ok) {
    toast.warning(lobbyBlockMessage(opened.reason))
    return
  }

  dismissIncomingRing(call.huddleId)
  toast.dismiss(toastIdFor(call.huddleId))
  closeBrowserNotificationByTag(toastIdFor(call.huddleId))
}

function declineIncomingCall(call: IncomingCall): void {
  dismissIncomingRing(call.huddleId)
  toast.dismiss(toastIdFor(call.huddleId))
  closeBrowserNotificationByTag(toastIdFor(call.huddleId))
  const removed = useHuddleStore.getState().removeIncomingCall(call.huddleId)
  void declineHuddle(call.huddleId).catch(() => {
    cancelIncomingRing(call.huddleId)
    if (removed) useHuddleStore.getState().upsertIncomingCall(removed, removed.receivedAt)
    toast.error('Could not decline huddle')
  })
}

function dismissIncomingCallLocally(call: IncomingCall): void {
  dismissIncomingRing(call.huddleId)
  toast.dismiss(toastIdFor(call.huddleId))
  closeBrowserNotificationByTag(toastIdFor(call.huddleId))
  useHuddleStore.getState().removeIncomingCall(call.huddleId)
}

function messageScheduledCall(call: IncomingCall, navigate: (to: string) => void): void {
  dismissIncomingCallLocally(call)
  navigate(`/conversations/${call.conversationId}`)
}

export function IncomingCallSurface() {
  const navigate = useNavigate()
  const incomingCalls = useHuddleStore((s) => s.incomingCalls)
  const activeConversationId = useHuddleStore((s) => s.active?.conversationId ?? null)
  const windowConversationId = useHuddleStore((s) => s.windowConversationId)

  if (incomingCalls.length === 0) return null

  const visible = incomingCalls.slice(-MAX_VISIBLE_CALLS).reverse()
  const scheduledCall = visible.find((call) => call.meetingId)
  const stackedCalls = scheduledCall
    ? visible.filter((call) => call.huddleId !== scheduledCall.huddleId)
    : visible

  return createPortal(
    <>
      {scheduledCall && (
        <ScheduledMeetingCard
          call={scheduledCall}
          canAccept={canAcceptIncomingCall({
            activeConversationId,
            windowConversationId,
            incomingConversationId: scheduledCall.conversationId,
          })}
          navigate={navigate}
        />
      )}
      {stackedCalls.length > 0 && (
        <div
          data-modal-independent
          style={{ position: 'fixed', zIndex: 9999, left: 24, bottom: 24 }}
          className="flex w-[min(360px,calc(100vw-48px))] flex-col gap-2"
        >
          {stackedCalls.map((call) => {
            const isScheduledMeeting = Boolean(call.meetingId)
            const canAccept = canAcceptIncomingCall({
              activeConversationId,
              windowConversationId,
              incomingConversationId: call.conversationId,
            })
            return (
              <div
                key={call.huddleId}
                className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#18181b]/95 shadow-[0_12px_44px_rgba(0,0,0,0.5)] backdrop-blur-xl"
              >
                <div className="flex items-center gap-3 p-3">
                  <div className="relative shrink-0">
                    <UserAvatar
                      name={call.startedBy.name}
                      src={call.startedBy.avatarUrl}
                      size="lg"
                      className="rounded-xl"
                    />
                    <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-green-500 text-white ring-2 ring-[#18181b]">
                      <PhoneCall className="h-3 w-3" />
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white/90">
                      {incomingCallTitle(call)}
                    </p>
                    <p className="truncate text-xs text-white/55">{incomingCallSubtitle(call)}</p>
                  </div>
                  {!canAccept && (
                    <span className="rounded-full bg-white/[0.08] px-2 py-1 text-[11px] font-medium text-white/55">
                      Busy
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 border-t border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isScheduledMeeting) {
                        declineIncomingCall(call)
                        return
                      }
                      messageScheduledCall(call, navigate)
                    }}
                    className={`flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold transition-colors ${
                      isScheduledMeeting
                        ? 'text-white/85 hover:bg-white/[0.08]'
                        : 'text-red-200 hover:bg-red-500/10'
                    }`}
                  >
                    {isScheduledMeeting ? (
                      <MessageCircle className="h-3.5 w-3.5" />
                    ) : (
                      <PhoneOff className="h-3.5 w-3.5" />
                    )}
                    {isScheduledMeeting ? 'Message' : 'Decline'}
                  </button>
                  <button
                    type="button"
                    disabled={!canAccept}
                    onClick={() => acceptIncomingCall(call)}
                    className="flex items-center justify-center gap-2 border-l border-white/[0.06] px-3 py-2 text-xs font-semibold text-green-100 transition-colors enabled:hover:bg-green-500/10 disabled:cursor-not-allowed disabled:text-white/30"
                  >
                    <PhoneCall className="h-3.5 w-3.5" />
                    Join
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </>,
    document.body,
  )
}

function ScheduledMeetingCard({
  call,
  canAccept,
  navigate,
}: {
  call: IncomingCall
  canAccept: boolean
  navigate: (to: string) => void
}) {
  return (
    <div
      data-modal-independent
      style={{ position: 'fixed', zIndex: 9999, inset: 0 }}
      className="pointer-events-none flex items-center justify-center px-4"
    >
      <div className="pointer-events-auto w-[min(520px,calc(100vw-32px))] overflow-hidden rounded-2xl bg-ink text-white shadow-[0_22px_70px_rgba(24,24,27,0.45)] ring-1 ring-white/15">
        <div className="relative px-6 pb-8 pt-5 text-center">
          <button
            type="button"
            onClick={() => dismissIncomingCallLocally(call)}
            className="absolute left-4 top-4 flex size-6 items-center justify-center rounded-full bg-black/25 text-white/80 transition-colors hover:bg-black/35 hover:text-white"
            aria-label="Dismiss"
          >
            <X className="size-3.5" />
          </button>
          <p className="mx-8 truncate text-lg font-semibold text-white">
            {incomingCallTitle(call)}
          </p>
          <p className="mt-1 truncate text-sm font-medium text-white/80">
            {incomingCallSubtitle(call)}
          </p>
          <div className="mt-16 flex justify-center">
            <div className="flex size-20 items-center justify-center rounded-full bg-white text-zinc-900 shadow-sm">
              <Users className="size-10" />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 border-t border-white/10 bg-accent">
          <button
            type="button"
            disabled={!canAccept}
            onClick={() => acceptIncomingCall(call)}
            className="flex items-center justify-center gap-2 px-4 py-4 text-sm font-semibold transition-colors enabled:hover:bg-white/10 disabled:cursor-not-allowed disabled:text-white/35"
          >
            <PhoneCall className="size-4" />
            Join
          </button>
          <button
            type="button"
            onClick={() => messageScheduledCall(call, navigate)}
            className="flex items-center justify-center gap-2 border-l border-white/10 px-4 py-4 text-sm font-semibold text-white/90 transition-colors hover:bg-white/10"
          >
            <MessageCircle className="size-4" />
            Message
          </button>
        </div>
      </div>
    </div>
  )
}
