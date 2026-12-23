import { describe, it, expect } from 'vitest'
import type { Server } from 'socket.io'
import { getUserPresence } from './presence'

function mockIo(sockets: Array<{ userId?: string; platform?: 'web' | 'mobile' }>): Server {
  const map = new Map(sockets.map((s, i) => [String(i), s]))
  return { sockets: { sockets: map } } as unknown as Server
}

describe('getUserPresence', () => {
  it('reports mobile-only when only a mobile socket is connected', () => {
    const io = mockIo([{ userId: 'u1', platform: 'mobile' }])
    expect(getUserPresence(io, 'u1')).toEqual({ web: false, mobile: true })
  })

  it('reports web-only when only a web socket is connected', () => {
    const io = mockIo([{ userId: 'u1', platform: 'web' }])
    expect(getUserPresence(io, 'u1')).toEqual({ web: true, mobile: false })
  })

  it('a web session does not mark mobile present (the push-blocking bug)', () => {
    const io = mockIo([
      { userId: 'u1', platform: 'web' },
      { userId: 'u1', platform: 'web' },
    ])
    expect(getUserPresence(io, 'u1').mobile).toBe(false)
  })

  it('treats an untagged socket as web (legacy clients)', () => {
    const io = mockIo([{ userId: 'u1' }])
    expect(getUserPresence(io, 'u1')).toEqual({ web: true, mobile: false })
  })

  it('reports both when the user is on web and mobile', () => {
    const io = mockIo([
      { userId: 'u1', platform: 'web' },
      { userId: 'u1', platform: 'mobile' },
    ])
    expect(getUserPresence(io, 'u1')).toEqual({ web: true, mobile: true })
  })

  it('ignores other users sockets', () => {
    const io = mockIo([
      { userId: 'u2', platform: 'mobile' },
      { userId: 'u1', platform: 'web' },
    ])
    expect(getUserPresence(io, 'u1')).toEqual({ web: true, mobile: false })
  })

  it('reports neither when the user has no sockets', () => {
    const io = mockIo([{ userId: 'u2', platform: 'web' }])
    expect(getUserPresence(io, 'u1')).toEqual({ web: false, mobile: false })
  })
})
