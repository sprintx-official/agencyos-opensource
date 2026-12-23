export type PortfolioMove = 'top' | 'up' | 'down' | 'bottom'

export function moveItem<T>(items: T[], from: number, to: number): T[] {
  const next = [...items]
  const [item] = next.splice(from, 1)
  next.splice(Math.max(0, Math.min(to, next.length)), 0, item)
  return next
}

export function moveTarget(index: number, length: number, move: PortfolioMove): number {
  if (move === 'top') return 0
  if (move === 'bottom') return length - 1
  return move === 'up' ? Math.max(0, index - 1) : Math.min(length - 1, index + 1)
}
