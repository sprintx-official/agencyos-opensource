interface ActivitySubjectUser {
  id: string
  firstName?: string | null
  lastName?: string | null
}

export function describeTimeEntryActivity(
  description: string,
  actorUserId: string,
  subjectUser: ActivitySubjectUser | null | undefined,
) {
  if (!subjectUser || subjectUser.id === actorUserId) return description
  const name = [subjectUser.firstName, subjectUser.lastName].filter(Boolean).join(' ')
  return `${description} for ${name || 'assigned user'}`
}
