import type { CallVideoBackgroundPreference } from '@agencyos/types'
import type { BackgroundVideoEffectResult } from './background-video-effect'

export type VideoBackgroundSelectionResult =
  | { status: 'active' }
  | { status: 'active-local-only' }
  | { status: 'pending' }
  | { status: 'pending-local-only' }
  | { status: 'unsupported' }
  | { status: 'failed' }
  | { status: 'failed-reset' }
  | { status: 'superseded' }

interface VideoBackgroundControllerDependencies {
  getCurrent: () => CallVideoBackgroundPreference
  apply: (preference: CallVideoBackgroundPreference) => Promise<BackgroundVideoEffectResult>
  commit: (preference: CallVideoBackgroundPreference) => void
  persist: (preference: CallVideoBackgroundPreference) => Promise<unknown>
}

const NONE_PREFERENCE: CallVideoBackgroundPreference = { version: 1, mode: 'none' }

function effectApplied(
  preference: CallVideoBackgroundPreference,
  result: BackgroundVideoEffectResult,
): boolean {
  return (
    result.status === 'enabled' ||
    result.status === 'disabled' ||
    (preference.mode === 'none' && result.status === 'skipped')
  )
}

export function createVideoBackgroundController({
  getCurrent,
  apply,
  commit,
  persist,
}: VideoBackgroundControllerDependencies) {
  let revision = 0
  let queue: Promise<unknown> = Promise.resolve()

  function enqueue(
    operation: () => Promise<VideoBackgroundSelectionResult>,
  ): Promise<VideoBackgroundSelectionResult> {
    const result = queue.then(operation, operation)
    queue = result.then(
      () => undefined,
      () => undefined,
    )
    return result
  }

  async function commitAndPersist(
    preference: CallVideoBackgroundPreference,
    state: 'active' | 'pending',
  ): Promise<VideoBackgroundSelectionResult> {
    commit(preference)
    try {
      await persist(preference)
      return { status: state }
    } catch {
      return { status: `${state}-local-only` }
    }
  }

  async function resetPreference(): Promise<void> {
    commit(NONE_PREFERENCE)
    try {
      await persist(NONE_PREFERENCE)
    } catch {
      return
    }
  }

  function select(
    next: CallVideoBackgroundPreference,
    cameraOn: boolean,
  ): Promise<VideoBackgroundSelectionResult> {
    const requestRevision = ++revision
    return enqueue(async () => {
      if (requestRevision !== revision) return { status: 'superseded' }
      const previous = getCurrent()
      if (!cameraOn) return commitAndPersist(next, 'pending')

      const result = await apply(next)
      if (requestRevision !== revision) return { status: 'superseded' }
      if (effectApplied(next, result)) return commitAndPersist(next, 'active')
      if (result.status === 'unsupported') return { status: 'unsupported' }
      if (result.status === 'skipped') return commitAndPersist(next, 'pending')

      try {
        const rollback = await apply(previous)
        if (requestRevision !== revision) return { status: 'superseded' }
        if (effectApplied(previous, rollback)) return { status: 'failed' }
      } catch {
        void 0
      }
      await resetPreference()
      return { status: 'failed-reset' }
    })
  }

  function restoreSaved(): Promise<VideoBackgroundSelectionResult> {
    const requestRevision = ++revision
    return enqueue(async () => {
      if (requestRevision !== revision) return { status: 'superseded' }
      const current = getCurrent()
      const result = await apply(current)
      if (requestRevision !== revision) return { status: 'superseded' }
      if (effectApplied(current, result)) return { status: 'active' }
      if (result.status === 'skipped') return { status: 'pending' }
      await resetPreference()
      return result.status === 'unsupported'
        ? { status: 'unsupported' }
        : { status: 'failed-reset' }
    })
  }

  return { restoreSaved, select }
}
