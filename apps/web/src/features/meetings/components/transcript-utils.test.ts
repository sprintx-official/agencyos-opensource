import { describe, expect, it } from 'vitest'
import {
  getFilteredTranscriptLines,
  getTranscriptSearchQuery,
  parseTranscript,
} from './transcript-utils'

describe('getTranscriptSearchQuery', () => {
  it('normalizes transcript search text before filtering', () => {
    expect(getTranscriptSearchQuery(' Next Steps ')).toBe('next steps')
    expect(getTranscriptSearchQuery('   ')).toBe('')
    expect(getTranscriptSearchQuery(undefined)).toBe('')
  })
})

describe('getFilteredTranscriptLines', () => {
  it('treats blank transcript search as no filter', () => {
    const lines = parseTranscript('Client: Need help\nBD: Next steps')

    expect(getFilteredTranscriptLines(lines, '   ')).toEqual(lines)
  })

  it('trims transcript search before matching speaker or text', () => {
    const lines = parseTranscript('Client: Need help\nBD: Next steps')

    expect(getFilteredTranscriptLines(lines, ' need ')).toEqual([
      { speaker: 'Client', timestamp: null, text: 'Need help' },
    ])
    expect(getFilteredTranscriptLines(lines, ' bd ')).toEqual([
      { speaker: 'BD', timestamp: null, text: 'Next steps' },
    ])
  })
})
