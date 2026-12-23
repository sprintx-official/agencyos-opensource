interface HuddleParticipantMetadata {
  isHuddleStarter?: boolean
  isAdmin?: boolean
}

export function parseHuddleParticipantMetadata(
  metadata: string | null | undefined,
): HuddleParticipantMetadata {
  try {
    const parsed = JSON.parse(metadata ?? '{}') as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const record = parsed as Record<string, unknown>
    return {
      ...(record.isHuddleStarter === true ? { isHuddleStarter: true } : {}),
      ...(record.isAdmin === true ? { isAdmin: true } : {}),
    }
  } catch {
    return {}
  }
}
