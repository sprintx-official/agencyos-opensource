export function canModerateCallParticipant({
  isAdmin,
  localUserId,
  participantIdentity,
}: {
  isAdmin: boolean
  localUserId?: string | null
  participantIdentity: string
}): boolean {
  return isAdmin && !!localUserId && participantIdentity !== localUserId
}
