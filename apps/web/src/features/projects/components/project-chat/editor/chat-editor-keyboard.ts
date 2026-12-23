const RICH_ENTER_BLOCKS = new Set(['listItem', 'blockquote', 'codeBlock', 'heading'])

export function shouldExitHeadingOnEnter(event: KeyboardEvent, activeBlocks: string[]): boolean {
  return event.key === 'Enter' && event.shiftKey && activeBlocks.includes('heading')
}

export function shouldSubmitOnEnter(event: KeyboardEvent, activeBlocks: string[]): boolean {
  if (event.key !== 'Enter') return false
  if (event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return false
  return !activeBlocks.some((block) => RICH_ENTER_BLOCKS.has(block))
}
