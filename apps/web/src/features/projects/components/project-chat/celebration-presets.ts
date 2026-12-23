import type { CelebrationKind } from '@agencyos/types'

interface CelebrationPreset {
  emojis: string[]
  template: (args: { actorName: string; subjectName: string; groupedCount?: number }) => string
}

export const CELEBRATION_PRESETS: Record<CelebrationKind, CelebrationPreset> = {
  deliverable_delivered: {
    emojis: ['🎉', '✨', '💫'],
    template: ({ actorName, subjectName, groupedCount }) =>
      groupedCount && groupedCount > 1
        ? `${groupedCount} deliverables delivered by ${actorName}`
        : `Deliverable "${subjectName}" delivered by ${actorName}`,
  },
  project_won: {
    emojis: ['🚀', '🎊', '✨'],
    template: ({ subjectName }) => `New project won: ${subjectName}`,
  },
  project_completed: {
    emojis: ['🏁', '🎉', '⭐'],
    template: ({ subjectName }) => `Project "${subjectName}" completed`,
  },
}
