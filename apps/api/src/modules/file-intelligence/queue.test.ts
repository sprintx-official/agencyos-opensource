import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ instances: 0, active: 0, overlap: 0, created: [] as string[] }))

vi.mock('pg-boss', () => ({
  default: class {
    constructor() {
      state.instances++
    }
    on() {}
    async start() {
      await new Promise((r) => setTimeout(r, 5))
    }
    async stop() {}
    async createQueue(name: string) {
      state.overlap = Math.max(state.overlap, ++state.active)
      await new Promise((r) => setTimeout(r, 5))
      state.active--
      if (name === 'broken') throw new Error('broken')
      state.created.push(name)
    }
  },
}))

import { getBoss, stopBoss } from './queue'

describe('getBoss', () => {
  beforeEach(async () => {
    process.env.DATABASE_URL = 'postgresql://localhost/unused'
    await stopBoss()
    Object.assign(state, { instances: 0, active: 0, overlap: 0, created: [] })
  })

  it('starts one instance for workers that ask at the same time', async () => {
    const [a, b, c] = await Promise.all([getBoss(), getBoss(), getBoss()])
    expect(state.instances).toBe(1)
    expect(a).toBe(b)
    expect(b).toBe(c)
  })

  it('never creates two queues at once, and carries on after a failure', async () => {
    const boss = await getBoss()
    const results = await Promise.allSettled(['a', 'broken', 'b'].map((n) => boss.createQueue(n)))
    expect(state.overlap).toBe(1)
    expect(state.created).toEqual(['a', 'b'])
    expect(results.map((r) => r.status)).toEqual(['fulfilled', 'rejected', 'fulfilled'])
  })
})
