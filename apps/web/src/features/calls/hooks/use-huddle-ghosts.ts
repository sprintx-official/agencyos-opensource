import { useEffect, useMemo, useState } from 'react'
import type { HuddleRecipientStatus, HuddleRecipientView } from '@agencyos/types'
import { useHuddleStore } from '../store/huddle-store'

export interface GhostTile {
  userId: string
  name: string
  avatarUrl: string | null
  status: Exclude<HuddleRecipientStatus, 'JOINED'>
}

const NO_ANSWER_MS = 45_000
const RESOLVED_FADE_MS = 4_000

export function useHuddleGhosts(): GhostTile[] {
  const recipients = useHuddleStore((s) => s.recipients)
  const participants = useHuddleStore((s) => s.participants)
  const updateRecipientStatus = useHuddleStore((s) => s.updateRecipientStatus)

  const liveIdentities = useMemo(() => new Set(participants.map((p) => p.identity)), [participants])

  const [hidden, setHidden] = useState<Set<string>>(new Set())

  const pending = useMemo(
    () =>
      recipients.filter(
        (r) => r.status !== 'JOINED' && !liveIdentities.has(r.userId) && !hidden.has(r.userId),
      ),
    [recipients, liveIdentities, hidden],
  )

  const ringingKey = useMemo(
    () =>
      pending
        .filter((r) => r.status === 'RINGING')
        .map((r) => r.userId)
        .sort()
        .join(','),
    [pending],
  )

  const resolvedKey = useMemo(
    () =>
      pending
        .filter((r) => r.status === 'DECLINED' || r.status === 'MISSED' || r.status === 'REMOVED')
        .map((r) => r.userId)
        .sort()
        .join(','),
    [pending],
  )

  useEffect(() => {
    if (!ringingKey) return
    const ids = ringingKey.split(',')
    const t = setTimeout(() => {
      for (const userId of ids) {
        if (
          useHuddleStore.getState().recipients.find((x) => x.userId === userId)?.status ===
          'RINGING'
        ) {
          updateRecipientStatus(userId, 'MISSED')
        }
      }
    }, NO_ANSWER_MS)
    return () => clearTimeout(t)
  }, [ringingKey, updateRecipientStatus])

  useEffect(() => {
    if (!resolvedKey) return
    const ids = resolvedKey.split(',')
    const timers = ids.map((userId) =>
      setTimeout(() => {
        setHidden((prev) => new Set(prev).add(userId))
      }, RESOLVED_FADE_MS),
    )
    return () => timers.forEach(clearTimeout)
  }, [resolvedKey])

  useEffect(() => {
    if (recipients.length === 0 && hidden.size > 0) setHidden(new Set())
  }, [recipients.length, hidden.size])

  return pending.map((r: HuddleRecipientView) => ({
    userId: r.userId,
    name: r.name,
    avatarUrl: r.avatarUrl,
    status: r.status as Exclude<HuddleRecipientStatus, 'JOINED'>,
  }))
}
