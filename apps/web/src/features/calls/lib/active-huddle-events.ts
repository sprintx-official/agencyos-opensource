export function shouldMountActiveHuddleEvents(args: {
  activeConversationId: string | null
  pathname: string
}): boolean {
  if (!args.activeConversationId) return false
  return getConversationIdFromPath(args.pathname) !== args.activeConversationId
}

function getConversationIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/conversations\/([^/]+)$/)
  if (!match?.[1]) return null
  try {
    return decodeURIComponent(match[1])
  } catch {
    return match[1]
  }
}
