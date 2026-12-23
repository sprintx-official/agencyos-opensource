self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { title: 'New notification' }
  }
  const title = data.title || 'New notification'
  const isCall = data.type === 'CALL_INCOMING'
  const isChat = data.type === 'MESSAGE' || data.type === 'MENTION' || data.type === 'THREAD_REPLY'
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const target = wins.find(
        (w) => w.url.startsWith(self.location.origin) && w.visibilityState === 'visible',
      )
      if (target) target.postMessage({ type: isCall ? 'play-call' : 'play-sound', data })
      await self.registration.showNotification(title, {
        body: data.body || '',
        tag: data.tag,
        data,
        icon: '/icon-192.png',
        badge: '/badge-72.png',
        renotify: isChat,
        requireInteraction: isCall,
        silent: Boolean(target),
      })
    })(),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const payload = event.notification.data || {}
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const w of wins) {
        if (w.url.startsWith(self.location.origin)) {
          w.postMessage({ type: 'deep-link', payload })
          return w.focus()
        }
      }
      const {
        type,
        recipientRole,
        projectId,
        conversationId,
        huddleId,
        messageId,
        parentMessageId,
        taskId,
        blockerId,
        deliverableId,
        meetingId,
        opportunityId,
      } = payload
      const ids = {
        type,
        recipientRole,
        projectId,
        conversationId,
        huddleId,
        messageId,
        parentMessageId,
        taskId,
        blockerId,
        deliverableId,
        meetingId,
        opportunityId,
      }
      return self.clients.openWindow(`/?np=${encodeURIComponent(JSON.stringify(ids))}`)
    })(),
  )
})

self.addEventListener('message', (event) => {
  const msg = event.data || {}
  if (msg.type !== 'close-notification' || typeof msg.tag !== 'string') return
  event.waitUntil(
    self.registration
      .getNotifications({ tag: msg.tag })
      .then((notifications) => notifications.forEach((notification) => notification.close())),
  )
})
