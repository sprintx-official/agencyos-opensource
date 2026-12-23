import {
  validateSenderCanReference,
  hydrateReferences,
} from '../../modules/project-chat/project-chat.references'
import type { ConversationLite } from '../lib/conversation-access'

export interface ReferenceInput {
  type: 'file' | 'doc' | 'blocker' | 'task'
  id: string
}

export interface ValidateRefsResult {
  ok: boolean
  refs: ReferenceInput[]
  deniedId?: string
}

function isReferenceInput(r: unknown): r is ReferenceInput {
  if (typeof r !== 'object' || r === null || !('type' in r) || !('id' in r)) return false
  const type = (r as { type: unknown }).type
  return (
    (type === 'file' || type === 'doc' || type === 'blocker' || type === 'task') &&
    typeof (r as { id: unknown }).id === 'string'
  )
}

export async function validateRefsForConversation(
  senderId: string,
  role: string,
  conversation: ConversationLite,
  raw: unknown,
): Promise<ValidateRefsResult> {
  if (!Array.isArray(raw)) return { ok: true, refs: [] }
  if (!raw.every(isReferenceInput)) return { ok: false, refs: [], deniedId: 'invalid-shape' }

  const refs = raw as ReferenceInput[]
  // doc/file refs are scoped to project membership and can't be validated in a
  // conversation without a project — drop them there. blocker and task refs
  // aren't project-scoped (access is per-user via blockerAccessFilter /
  // taskAccessFilter), so they're allowed in any conversation, DMs included.
  const allowed = conversation.projectId
    ? refs
    : refs.filter((r) => r.type === 'blocker' || r.type === 'task')
  if (allowed.length === 0) return { ok: true, refs: [] }

  const validation = await validateSenderCanReference(senderId, role, allowed)
  if (!validation.ok) return { ok: false, refs: [], deniedId: validation.deniedId }
  return { ok: true, refs: allowed }
}

export async function hydrateRefsForReader(userId: string, role: string, refs: ReferenceInput[]) {
  if (refs.length === 0) return []
  return hydrateReferences(userId, role, refs)
}
