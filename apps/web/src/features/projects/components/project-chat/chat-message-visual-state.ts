interface ChatMessageVisualState {
  highlighted?: boolean
  threadOpen?: boolean
  isErrored: boolean
}

export function getChatMessageVisualStateClasses({
  highlighted,
  threadOpen,
  isErrored,
}: ChatMessageVisualState) {
  if (isErrored) return 'bg-red-50/40 border-l-transparent group-hover:border-l-accent/30'
  if (highlighted) return 'bg-yellow-100/60 animate-pulse border-l-transparent'
  if (threadOpen) return 'bg-warm/60 border-l-accent'
  return 'border-l-transparent group-hover:border-l-accent/30 hover:bg-warm/30'
}
