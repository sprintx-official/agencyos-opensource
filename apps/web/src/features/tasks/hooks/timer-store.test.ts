import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.stubGlobal('localStorage', {
  getItem: vi.fn(() => null),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
})

const { useTimerStore } = await import('./timer-store')
const initialState = useTimerStore.getInitialState()

describe('timer store', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-07-16T00:00:01.000Z'))
    useTimerStore.setState(initialState, true)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns the minimum loggable hours for a visible short timer run', () => {
    useTimerStore.getState().start('task-1')
    vi.setSystemTime(new Date('2026-07-16T00:00:02.000Z'))

    expect(useTimerStore.getState().stop()).toEqual({ taskId: 'task-1', hours: 0.01 })
  })

  it('rounds longer runs to hundredths of an hour', () => {
    useTimerStore.getState().start('task-1')
    vi.setSystemTime(new Date('2026-07-16T01:30:01.000Z'))

    expect(useTimerStore.getState().stop()).toEqual({ taskId: 'task-1', hours: 1.5 })
  })

  it('restores elapsed time from a server timer after local state is lost', () => {
    useTimerStore.getState().start('task-2', new Date('2026-07-15T23:00:01.000Z').getTime())

    expect(useTimerStore.getState()).toMatchObject({
      taskId: 'task-2',
      elapsed: 3_600_000,
      isRunning: true,
    })
  })
})
