import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'

describe('service worker chat notifications', () => {
  it('re-alerts when a new chat message replaces an existing conversation notification', async () => {
    const handlers = new Map<string, (event: unknown) => void>()
    const showNotification = vi.fn(async () => undefined)
    const pending: Promise<unknown>[] = []
    const self = {
      location: { origin: 'https://os.example.com' },
      registration: { showNotification },
      clients: {
        matchAll: vi.fn(async () => []),
      },
      addEventListener: (type: string, handler: (event: unknown) => void) => {
        handlers.set(type, handler)
      },
      skipWaiting: vi.fn(),
    }

    const source = readFileSync(new URL('../../../public/sw.js', import.meta.url), 'utf8')
    runInNewContext(source, { self, URLSearchParams })

    handlers.get('push')?.({
      data: {
        json: () => ({
          type: 'MESSAGE',
          title: 'Project',
          body: 'New message',
          tag: 'conv:conversation-1',
        }),
      },
      waitUntil: (promise: Promise<unknown>) => pending.push(promise),
    })
    await Promise.all(pending)

    expect(showNotification).toHaveBeenCalledWith(
      'Project',
      expect.objectContaining({
        tag: 'conv:conversation-1',
        renotify: true,
      }),
    )
  })
})
