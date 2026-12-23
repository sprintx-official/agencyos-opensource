import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './app'
import './index.css'
import { useAuthStore } from '@/shared/lib/auth'
import { deepLinkFrom } from '@/shared/lib/deep-link'

function resolveColdStartNotification() {
  const raw = new URLSearchParams(window.location.search).get('np')
  if (!raw) return
  try {
    window.history.replaceState(null, '', deepLinkFrom(JSON.parse(raw)))
  } catch {
    window.history.replaceState(null, '', '/')
  }
}

resolveColdStartNotification()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

function showAppUpdatedToast() {
  void import('sonner').then(({ toast }) => {
    toast('AgencyOS updated', {
      description: 'A new version is available.',
      duration: Infinity,
      action: {
        label: 'Reload',
        onClick: () => window.location.reload(),
      },
    })
  })
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        if (registration.waiting && navigator.serviceWorker.controller) {
          showAppUpdatedToast()
        }
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing
          if (!newWorker) return
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              showAppUpdatedToast()
            }
          })
        })
      })
      .catch((err) => {
        console.warn('SW registration failed', err)
      })
  })
  navigator.serviceWorker.addEventListener('message', (event) => {
    const msg = event.data
    if (msg && msg.type === 'deep-link' && msg.payload) {
      window.dispatchEvent(
        new CustomEvent('agency:notification-click', {
          detail: { url: deepLinkFrom(msg.payload), payload: msg.payload },
        }),
      )
    }
    if (msg && msg.type === 'play-sound') {
      import('@/shared/lib/notification-sound').then((m) => m.playMessageSound())
    }
    if (msg && msg.type === 'play-call') {
      const tag = typeof msg.data?.tag === 'string' ? msg.data.tag : 'incoming-call:call'
      const huddleId =
        typeof msg.data?.huddleId === 'string'
          ? msg.data.huddleId
          : tag.replace(/^incoming-call:/, '')
      import('@/features/calls/lib/call-ring').then((m) => m.beginIncomingRing(huddleId, () => {}))
    }
  })

  // typeof guard: Notification is undefined on iOS Safari < 16.4
  if (
    typeof Notification !== 'undefined' &&
    Notification.permission === 'granted' &&
    useAuthStore.getState().user
  ) {
    import('@/shared/lib/push-subscription').then((m) => m.subscribeToPush())
  }
}
