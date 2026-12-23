import { confirmHuddleJoined } from '../api/huddle-client'

type ConfirmJoined = (huddleId: string) => Promise<void>

export async function confirmJoinedWithoutBlocking(
  huddleId: string,
  confirm: ConfirmJoined = confirmHuddleJoined,
): Promise<void> {
  try {
    await confirm(huddleId)
  } catch {
    // Confirmation is best-effort; the media session continues without it.
  }
}
