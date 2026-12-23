export function scopeWorkStatusMemberIds(memberIds: string[], memberId?: string): string[] {
  if (!memberId) return memberIds
  return memberIds.includes(memberId) ? [memberId] : []
}
