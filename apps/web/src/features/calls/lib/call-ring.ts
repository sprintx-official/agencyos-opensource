let ctx: AudioContext | null = null
let ringTimer: ReturnType<typeof setInterval> | null = null
let unlocked = false

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const Ctor =
      window.AudioContext ||
      (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    ctx = new Ctor()
  }
  return ctx
}

function unlock() {
  if (unlocked) return
  const c = getCtx()
  if (!c) return
  void c.resume().then(() => {
    unlocked = true
  })
}

if (typeof window !== 'undefined') {
  const events = ['click', 'keydown', 'touchstart', 'pointerdown'] as const
  const handler = () => {
    unlock()
    for (const ev of events) window.removeEventListener(ev, handler)
  }
  for (const ev of events) window.addEventListener(ev, handler)
}

function playBurst(c: AudioContext) {
  const now = c.currentTime
  const gain = c.createGain()
  gain.connect(c.destination)
  gain.gain.setValueAtTime(0, now)

  for (const start of [0, 0.6]) {
    for (const freq of [440, 480]) {
      const osc = c.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = freq
      osc.connect(gain)
      osc.start(now + start)
      osc.stop(now + start + 0.4)
    }
    gain.gain.setValueAtTime(0.0001, now + start)
    gain.gain.exponentialRampToValueAtTime(0.18, now + start + 0.05)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + start + 0.4)
  }
}

const RING_CADENCE_MS = 3_000

function startRing(): void {
  if (ringTimer) return
  const c = getCtx()
  if (!c) return
  if (c.state === 'suspended') void c.resume()
  playBurst(c)
  ringTimer = setInterval(() => {
    const live = getCtx()
    if (live) playBurst(live)
  }, RING_CADENCE_MS)
}

function stopRing(): void {
  if (ringTimer) {
    clearInterval(ringTimer)
    ringTimer = null
  }
}

const RING_TIMEOUT_MS = 45_000

interface ActiveIncomingRing {
  timer: ReturnType<typeof setTimeout>
  onTimeout: (huddleId: string) => void
}

const active = new Map<string, ActiveIncomingRing>()
const dismissed = new Set<string>()

function forgetOldDismissals(): void {
  if (dismissed.size > 200) dismissed.delete(dismissed.values().next().value as string)
}

function clearIncomingRing(huddleId: string): void {
  const entry = active.get(huddleId)
  if (entry) clearTimeout(entry.timer)
  active.delete(huddleId)
  if (active.size === 0) stopRing()
}

export function beginIncomingRing(huddleId: string, onTimeout: (huddleId: string) => void): void {
  const existing = active.get(huddleId)
  if (existing) {
    existing.onTimeout = onTimeout
    return
  }
  if (dismissed.has(huddleId)) return
  active.set(huddleId, {
    timer: setTimeout(() => {
      const entry = active.get(huddleId)
      const latestOnTimeout = entry?.onTimeout ?? onTimeout
      dismissIncomingRing(huddleId)
      latestOnTimeout(huddleId)
    }, RING_TIMEOUT_MS),
    onTimeout,
  })
  startRing()
}

export function silenceIncomingRing(huddleId: string): void {
  clearIncomingRing(huddleId)
}

export function dismissIncomingRing(huddleId: string): void {
  clearIncomingRing(huddleId)
  dismissed.add(huddleId)
  forgetOldDismissals()
}

export function cancelIncomingRing(huddleId: string): void {
  clearIncomingRing(huddleId)
  dismissed.delete(huddleId)
}

export function isIncomingDismissed(huddleId: string): boolean {
  return dismissed.has(huddleId)
}
