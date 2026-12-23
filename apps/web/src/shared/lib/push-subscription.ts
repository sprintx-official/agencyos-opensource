import { api } from './api'
import { toast } from 'sonner'

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

function urlBase64ToUint8Array(base64: string): BufferSource {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const b64 = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(b64)
  const arr = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i)
  return arr
}

async function getRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null
  try {
    return (await navigator.serviceWorker.getRegistration()) ?? null
  } catch {
    return null
  }
}

let inFlight: Promise<void> | null = null

export function subscribeToPush(options: { notifyOnError?: boolean } = {}): Promise<void> {
  inFlight ??= runSubscribe(options.notifyOnError ?? false).finally(() => {
    inFlight = null
  })
  return inFlight
}

async function runSubscribe(notifyOnError: boolean): Promise<void> {
  if (!VAPID_PUBLIC_KEY) {
    console.warn('VITE_VAPID_PUBLIC_KEY missing; skipping push subscribe')
    return
  }
  const reg = await getRegistration()
  if (!reg) return
  try {
    // Re-sent to the server each time to repair server-side deletions (e.g. logout elsewhere)
    let sub = await reg.pushManager.getSubscription()
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      })
    }
    const json = sub.toJSON()
    await api.post('/notifications/push/subscribe', {
      kind: 'WEB',
      endpoint: json.endpoint,
      keys: json.keys,
      userAgent: navigator.userAgent,
    })
  } catch (err) {
    console.warn('push subscribe failed', err)
    if (notifyOnError) {
      toast.error("Couldn't enable background notifications. Try again or reload.")
    }
  }
}

export async function unsubscribeFromPush(): Promise<void> {
  const reg = await getRegistration()
  if (!reg) return
  try {
    const sub = await reg.pushManager.getSubscription()
    if (!sub) return
    const endpoint = sub.endpoint
    await sub.unsubscribe()
    await api.delete('/notifications/push/subscribe', { data: { endpointOrToken: endpoint } })
  } catch (err) {
    console.warn('push unsubscribe failed', err)
  }
}
