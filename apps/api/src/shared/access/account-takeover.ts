import { forbidden } from '../lib/http-error'
import { prisma } from '../lib/prisma'
import { accessStateOf } from './access-state'

/*
 * Changing someone's password or sign-in email is a way to sign in as them. A custom role can
 * reach more than HR, so only an owner may do either to an account that has one.
 */

interface Actor {
  userId: string
  role: string
}

export const OWNER_ONLY_LOGIN_MESSAGE =
  'Only an owner can change the sign-in details of this account'

// Guards an account's sign-in email, password, role and status; other profile fields are not covered.
export function assertCanChangeSignInDetails(actorRole: string, targetRole: string | undefined) {
  if (targetRole === 'OWNER' && actorRole !== 'OWNER') {
    throw forbidden("Only owners can change an owner's sign-in details")
  }
}

export function mayTakeOver(actor: Actor, target: { accessRoleId?: string | null }): boolean {
  return !target.accessRoleId || actor.role === 'OWNER'
}

/** False when this email change would hand the actor someone else's sign-in. */
export async function mayChangeEmail(actor: Actor, userId: string, email: string | undefined) {
  if (email === undefined) return true
  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, accessRoleId: true },
  })
  if (!target || target.email === email) return true
  // A custom role that reaches employee records must not reach logins through them.
  if (accessStateOf(actor.userId)?.accessRole) return false
  return mayTakeOver(actor, target)
}
