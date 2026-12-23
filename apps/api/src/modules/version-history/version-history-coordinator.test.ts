import type { VersionHistorySubject } from '@agencyos/types'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  VERSION_HISTORY_IDLE_MS,
  VERSION_HISTORY_MAX_MS,
  VersionHistoryCoordinator,
} from './version-history-coordinator'

const loggerMock = vi.hoisted(() => ({ error: vi.fn() }))

vi.mock('../../shared/lib/logger', () => ({ logger: loggerMock }))

const subject: VersionHistorySubject = { kind: 'DOCUMENT', id: 'doc-1' }
const snapshot = vi.fn(() => Promise.resolve({ title: 'Doc', content: '<p>Changed</p>' }))

describe('VersionHistoryCoordinator', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-08-23T10:00:00.000Z'))
    snapshot.mockClear()
    loggerMock.error.mockClear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('checkpoints after two minutes without a change', async () => {
    const checkpoint = vi.fn().mockResolvedValue(undefined)
    const coordinator = new VersionHistoryCoordinator({ checkpoint })

    coordinator.markChanged({ subject, actorId: 'user-1', snapshot })
    await vi.advanceTimersByTimeAsync(VERSION_HISTORY_IDLE_MS - 1)
    expect(checkpoint).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)

    expect(checkpoint).toHaveBeenCalledOnce()
    expect(checkpoint).toHaveBeenCalledWith(
      expect.objectContaining({
        subject,
        primaryEditorId: 'user-1',
        contributorIds: ['user-1'],
        trigger: 'AUTO',
      }),
    )
    expect(coordinator.pending(subject)).toBeNull()
  })

  it('resets idle time but checkpoints at ten minutes of continuous editing', async () => {
    const checkpoint = vi.fn().mockResolvedValue(undefined)
    const coordinator = new VersionHistoryCoordinator({ checkpoint })

    coordinator.markChanged({ subject, actorId: 'user-1', snapshot })
    for (let minute = 1; minute < 10; minute += 1) {
      await vi.advanceTimersByTimeAsync(VERSION_HISTORY_MAX_MS / 10)
      coordinator.markChanged({
        subject,
        actorId: minute % 2 === 0 ? 'user-1' : 'user-2',
        snapshot,
      })
    }
    expect(checkpoint).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(VERSION_HISTORY_MAX_MS / 10)

    expect(checkpoint).toHaveBeenCalledOnce()
    expect(checkpoint).toHaveBeenCalledWith(
      expect.objectContaining({
        primaryEditorId: 'user-2',
        contributorIds: ['user-1', 'user-2'],
      }),
    )
  })

  it('flushes explicitly and cancels both timers', async () => {
    const checkpoint = vi.fn().mockResolvedValue(undefined)
    const coordinator = new VersionHistoryCoordinator({ checkpoint })
    coordinator.markChanged({ subject, actorId: 'user-1', snapshot })

    await coordinator.flush(subject)
    await vi.runAllTimersAsync()

    expect(checkpoint).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('keeps an in-flight window visible until its checkpoint succeeds', async () => {
    let resolveCheckpoint!: () => void
    const checkpoint = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveCheckpoint = resolve
        }),
    )
    const coordinator = new VersionHistoryCoordinator({ checkpoint })
    coordinator.markChanged({ subject, actorId: 'user-1', snapshot })

    const flush = coordinator.flush(subject)
    await Promise.resolve()

    expect(coordinator.pending(subject)?.primaryEditorId).toBe('user-1')
    resolveCheckpoint()
    await flush
    expect(coordinator.pending(subject)).toBeNull()
  })

  it('retains and retries pending state after a writer failure', async () => {
    const checkpoint = vi
      .fn()
      .mockRejectedValueOnce(new Error('database unavailable'))
      .mockResolvedValueOnce(undefined)
    const coordinator = new VersionHistoryCoordinator({ checkpoint })
    coordinator.markChanged({ subject, actorId: 'user-1', snapshot })

    await expect(coordinator.flush(subject)).rejects.toThrow('database unavailable')
    expect(coordinator.pending(subject)?.contributorIds).toEqual(['user-1'])
    expect(loggerMock.error).toHaveBeenCalledOnce()
    await coordinator.flush(subject)

    expect(checkpoint).toHaveBeenCalledTimes(2)
    expect(coordinator.pending(subject)).toBeNull()
  })

  it('immediately flushes an overdue hydrated window', async () => {
    const checkpoint = vi.fn().mockResolvedValue(undefined)
    const coordinator = new VersionHistoryCoordinator({ checkpoint })
    coordinator.hydrate(
      subject,
      {
        windowStartedAt: new Date('2026-08-23T09:55:00.000Z'),
        lastChangedAt: new Date('2026-08-23T09:57:00.000Z'),
        primaryEditorId: 'user-1',
        contributorIds: ['user-1'],
        trigger: 'AUTO',
      },
      snapshot,
    )

    await vi.advanceTimersByTimeAsync(0)

    expect(checkpoint).toHaveBeenCalledOnce()
  })

  it('clears pending rooms and timers when destroyed', () => {
    const coordinator = new VersionHistoryCoordinator({ checkpoint: vi.fn() })
    coordinator.markChanged({ subject, actorId: 'user-1', snapshot })

    coordinator.destroy()

    expect(coordinator.pending(subject)).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
  })
})
