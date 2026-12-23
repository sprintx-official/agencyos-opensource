interface QuickReaction {
  emoji: string
  label: string
}

export const QUICK_REACTIONS: QuickReaction[] = [
  { emoji: '\u{1F44D}', label: 'React with thumbs up' },
  { emoji: '\u{2705}', label: 'React with tick' },
]
