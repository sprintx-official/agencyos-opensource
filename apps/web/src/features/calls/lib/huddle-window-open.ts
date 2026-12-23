import { toast } from 'sonner'
import { useHuddleStore } from '../store/huddle-store'

interface HuddleWindowIntent {
  conversationId: string
  huddleId?: string
  micEnabled: boolean
  camEnabled: boolean
  deviceIds: { mic?: string; speaker?: string; cam?: string }
}

const WIDTH = 720
const HEIGHT = 560

function openHuddleWindow(intent: HuddleWindowIntent): Window | null {
  const params = new URLSearchParams()
  params.set('mic', intent.micEnabled ? '1' : '0')
  params.set('cam', intent.camEnabled ? '1' : '0')
  if (intent.huddleId) params.set('huddleId', intent.huddleId)
  if (intent.deviceIds.mic) params.set('micId', intent.deviceIds.mic)
  if (intent.deviceIds.speaker) params.set('spkId', intent.deviceIds.speaker)
  if (intent.deviceIds.cam) params.set('camId', intent.deviceIds.cam)

  const url = `/calls/window/${intent.conversationId}?${params.toString()}`

  const left = Math.round(window.screenX + (window.outerWidth - WIDTH) / 2)
  const top = Math.round(window.screenY + (window.outerHeight - HEIGHT) / 2)
  const features = `popup=yes,width=${WIDTH},height=${HEIGHT},left=${left},top=${top}`

  return window.open(url, `huddle-${intent.conversationId}`, features)
}

export function openHuddleWindowOrPrompt(intent: HuddleWindowIntent): void {
  const win = openHuddleWindow(intent)
  if (win) {
    useHuddleStore.getState().setHuddleWindow({
      conversationId: intent.conversationId,
      huddleId: intent.huddleId,
      lastSeenAt: Date.now(),
    })
    const poll = setInterval(() => {
      if (!win.closed) return
      clearInterval(poll)
      const store = useHuddleStore.getState()
      if (store.huddleWindow?.conversationId === intent.conversationId) store.setHuddleWindow(null)
    }, 1_000)
    return
  }
  toast.error('Allow pop-ups to open the call window', {
    action: {
      label: 'Open call window',
      onClick: () => openHuddleWindowOrPrompt(intent),
    },
    duration: 10_000,
  })
}
