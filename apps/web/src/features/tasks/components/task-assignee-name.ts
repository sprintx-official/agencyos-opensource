export function assigneeSearchName(user: { firstName?: string | null; lastName?: string | null }) {
  return [user.firstName, user.lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ')
}
