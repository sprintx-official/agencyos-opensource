export type HuddleRailTab = 'workspace' | 'thread' | 'people'

export function selectHuddleRailTab(
  current: HuddleRailTab | null,
  next: HuddleRailTab,
): HuddleRailTab | null {
  return current === next ? null : next
}
