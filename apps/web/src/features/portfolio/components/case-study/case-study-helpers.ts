import type { PortfolioCaseStudy } from '@agencyos/types'

export const emptyCaseStudy: PortfolioCaseStudy = {
  sector: '',
  kind: '',
  services: [],
  about: { intro: '', parts: [] },
  problem: [],
  solution: [],
  results: [],
  challenges: [],
  stack: [],
  process: [],
}

export function nameLeaks(anonymousName: string, title: string) {
  const anon = anonymousName.toLocaleLowerCase()
  if (!anon.trim() || !title.trim()) return false
  const words = title
    .toLocaleLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 4 && !['platform', 'chatbot', 'dashboard'].includes(word))
  return anon.includes(title.toLocaleLowerCase()) || words.some((word) => anon.includes(word))
}
