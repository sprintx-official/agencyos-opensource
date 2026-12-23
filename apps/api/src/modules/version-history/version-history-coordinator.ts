import type { VersionHistorySubject } from '@agencyos/types'
import { logger } from '../../shared/lib/logger'
import {
  normalizeVersionSnapshot,
  versionSnapshotHash,
  type VersionSnapshot,
} from './version-history-content'
import type { PendingVersionHistoryState, VersionHistoryChange } from './version-history-pending'
import { createRevisionIfChanged, type CreateRevisionInput } from './version-history.repository'

export const VERSION_HISTORY_IDLE_MS = 120_000
export const VERSION_HISTORY_MAX_MS = 600_000

export function versionHistorySubjectKey(subject: VersionHistorySubject): string {
  return subject.kind === 'DOCUMENT' ? `doc:${subject.id}` : `task-description:${subject.id}`
}

type SnapshotProvider = () => VersionSnapshot | Promise<VersionSnapshot>
type CheckpointWriter = (input: CreateRevisionInput) => Promise<unknown>

interface WindowState extends PendingVersionHistoryState {
  subject: VersionHistorySubject
  snapshot: SnapshotProvider
  idleTimer: NodeJS.Timeout | null
  maxTimer: NodeJS.Timeout | null
  retryNotBefore: number | null
}

interface RoomState {
  window: WindowState | null
  flushingWindow: WindowState | null
  flushPromise: Promise<void> | null
}

interface VersionHistoryCoordinatorOptions {
  checkpoint?: CheckpointWriter
  onCleared?: (
    subject: VersionHistorySubject,
    state: PendingVersionHistoryState,
  ) => void | Promise<void>
  now?: () => Date
}

export class VersionHistoryCoordinator {
  private readonly rooms = new Map<string, RoomState>()
  private readonly checkpoint: CheckpointWriter
  private readonly onCleared?: VersionHistoryCoordinatorOptions['onCleared']
  private readonly now: () => Date
  private destroyed = false

  constructor(options: VersionHistoryCoordinatorOptions = {}) {
    this.checkpoint = options.checkpoint ?? createRevisionIfChanged
    this.onCleared = options.onCleared
    this.now = options.now ?? (() => new Date())
  }

  markChanged(change: VersionHistoryChange): void {
    if (this.destroyed) return
    const key = versionHistorySubjectKey(change.subject)
    const room = this.rooms.get(key) ?? {
      window: null,
      flushingWindow: null,
      flushPromise: null,
    }
    const changedAt = this.now()

    if (!room.window) {
      room.window = this.createWindow(change, changedAt)
      this.rooms.set(key, room)
      this.schedule(room.window)
      return
    }

    const window = room.window
    window.lastChangedAt = changedAt
    window.primaryEditorId = change.actorId
    window.contributorIds = [...new Set([...window.contributorIds, change.actorId])]
    window.snapshot = change.snapshot
    window.retryNotBefore = null
    if (change.trigger && change.trigger !== 'AUTO') window.trigger = change.trigger
    this.schedule(window)
  }

  hydrate(
    subject: VersionHistorySubject,
    state: PendingVersionHistoryState,
    snapshot: SnapshotProvider,
  ): void {
    if (this.destroyed) return
    const key = versionHistorySubjectKey(subject)
    const existing = this.rooms.get(key)
    if (existing?.window) this.clearTimers(existing.window)
    const room = existing ?? { window: null, flushingWindow: null, flushPromise: null }
    room.window = {
      ...state,
      contributorIds: [...new Set(state.contributorIds)],
      subject,
      snapshot,
      idleTimer: null,
      maxTimer: null,
      retryNotBefore: null,
    }
    this.rooms.set(key, room)
    this.schedule(room.window)
  }

  pending(subject: VersionHistorySubject): PendingVersionHistoryState | null {
    const room = this.rooms.get(versionHistorySubjectKey(subject))
    const window = room?.window ?? room?.flushingWindow
    if (!window) return null
    return {
      windowStartedAt: window.windowStartedAt,
      lastChangedAt: window.lastChangedAt,
      primaryEditorId: window.primaryEditorId,
      contributorIds: [...window.contributorIds],
      trigger: window.trigger,
    }
  }

  async flush(subject: VersionHistorySubject): Promise<void> {
    const key = versionHistorySubjectKey(subject)
    const room = this.rooms.get(key)
    if (!room) return
    if (room.flushPromise) return room.flushPromise
    const window = room.window
    if (!window) return

    room.window = null
    room.flushingWindow = window
    this.clearTimers(window)
    const flushPromise = this.writeWindow(window)
      .then(async () => {
        await this.onCleared?.(subject, this.publicState(window))
        if (!room.window) this.rooms.delete(key)
      })
      .catch((error: unknown) => {
        this.restoreFailedWindow(room, window)
        logger.error({ err: error, subject }, 'version history checkpoint failed')
        throw error
      })
      .finally(() => {
        room.flushingWindow = null
        room.flushPromise = null
      })
    room.flushPromise = flushPromise
    return flushPromise
  }

  clear(subject: VersionHistorySubject): void {
    const key = versionHistorySubjectKey(subject)
    const room = this.rooms.get(key)
    if (!room) return
    if (room.window) this.clearTimers(room.window)
    room.window = null
    if (!room.flushPromise) this.rooms.delete(key)
  }

  destroy(): void {
    this.destroyed = true
    for (const room of this.rooms.values()) {
      if (room.window) this.clearTimers(room.window)
    }
    this.rooms.clear()
  }

  private createWindow(change: VersionHistoryChange, changedAt: Date): WindowState {
    return {
      subject: change.subject,
      windowStartedAt: changedAt,
      lastChangedAt: changedAt,
      primaryEditorId: change.actorId,
      contributorIds: [change.actorId],
      trigger: change.trigger ?? 'AUTO',
      snapshot: change.snapshot,
      idleTimer: null,
      maxTimer: null,
      retryNotBefore: null,
    }
  }

  private schedule(window: WindowState): void {
    this.clearTimers(window)
    const now = this.now().getTime()
    const retryAt = window.retryNotBefore ?? 0
    const idleAt = Math.max(window.lastChangedAt.getTime() + VERSION_HISTORY_IDLE_MS, retryAt)
    const maxAt = Math.max(window.windowStartedAt.getTime() + VERSION_HISTORY_MAX_MS, retryAt)
    window.idleTimer = setTimeout(
      () => void this.flush(window.subject).catch(() => undefined),
      Math.max(0, idleAt - now),
    )
    window.maxTimer = setTimeout(
      () => void this.flush(window.subject).catch(() => undefined),
      Math.max(0, maxAt - now),
    )
  }

  private clearTimers(window: WindowState): void {
    if (window.idleTimer) clearTimeout(window.idleTimer)
    if (window.maxTimer) clearTimeout(window.maxTimer)
    window.idleTimer = null
    window.maxTimer = null
  }

  private async writeWindow(window: WindowState): Promise<void> {
    const snapshot = normalizeVersionSnapshot(window.subject, await window.snapshot())
    await this.checkpoint({
      subject: window.subject,
      snapshot,
      contentHash: versionSnapshotHash(snapshot),
      primaryEditorId: window.primaryEditorId,
      contributorIds: window.contributorIds,
      trigger: window.trigger,
    })
  }

  private restoreFailedWindow(room: RoomState, failed: WindowState): void {
    const next = room.window
    if (next) this.clearTimers(next)
    const nextIsLatest = next && next.lastChangedAt >= failed.lastChangedAt
    const restored: WindowState = {
      ...failed,
      windowStartedAt:
        next && next.windowStartedAt < failed.windowStartedAt
          ? next.windowStartedAt
          : failed.windowStartedAt,
      lastChangedAt: nextIsLatest ? next.lastChangedAt : failed.lastChangedAt,
      primaryEditorId: nextIsLatest ? next.primaryEditorId : failed.primaryEditorId,
      contributorIds: [...new Set([...failed.contributorIds, ...(next?.contributorIds ?? [])])],
      trigger: next && next.trigger !== 'AUTO' ? next.trigger : failed.trigger,
      snapshot: nextIsLatest ? next.snapshot : failed.snapshot,
      idleTimer: null,
      maxTimer: null,
      retryNotBefore: this.now().getTime() + VERSION_HISTORY_IDLE_MS,
    }
    room.window = restored
    this.schedule(restored)
  }

  private publicState(window: WindowState): PendingVersionHistoryState {
    return {
      windowStartedAt: window.windowStartedAt,
      lastChangedAt: window.lastChangedAt,
      primaryEditorId: window.primaryEditorId,
      contributorIds: [...window.contributorIds],
      trigger: window.trigger,
    }
  }
}
