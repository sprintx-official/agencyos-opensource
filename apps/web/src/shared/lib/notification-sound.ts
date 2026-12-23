// A short two-note tone made with Web Audio, so there is no sound file to ship or fetch.
let context: AudioContext | null = null
let unlocked = false

function getContext(): AudioContext {
  context ??= new AudioContext()
  return context
}

// Browsers keep audio suspended until the user has interacted with the page.
function unlock() {
  if (unlocked) return
  try {
    void getContext()
      .resume()
      .then(() => {
        unlocked = true
      })
      .catch(() => {})
  } catch {
    // No Web Audio: the app stays silent.
  }
}

if (typeof window !== 'undefined') {
  const events = ['click', 'keydown', 'touchstart', 'pointerdown'] as const
  const handler = () => {
    unlock()
    for (const ev of events) window.removeEventListener(ev, handler)
  }
  for (const ev of events) window.addEventListener(ev, handler)
}

export function playMessageSound() {
  try {
    const ctx = getContext()
    const gain = ctx.createGain()
    gain.connect(ctx.destination)
    gain.gain.setValueAtTime(0.12, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25)
    const oscillator = ctx.createOscillator()
    oscillator.frequency.setValueAtTime(880, ctx.currentTime)
    oscillator.frequency.setValueAtTime(1175, ctx.currentTime + 0.09)
    oscillator.connect(gain)
    oscillator.start()
    oscillator.stop(ctx.currentTime + 0.25)
  } catch (err) {
    console.warn('[notification-sound] threw:', err)
  }
}

export function isAudioUnlocked(): boolean {
  return unlocked
}
