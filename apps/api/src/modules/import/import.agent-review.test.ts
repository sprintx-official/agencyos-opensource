import { describe, expect, it } from 'vitest'
import { agentMessageContent, createAgentReview, suggestAgentReview } from './import.agent-review'

describe('imported message agent review', () => {
  const content = '🚀 Build login. Client pays $2,000. Ship Friday.'

  it('marks every occurrence of an exact commercial passage using Unicode positions', () => {
    const review = suggestAgentReview('🚀 Pay $50. Pay $50.', ['Pay $50.'])
    expect(review).toMatchObject({ approved: false, detectionStatus: 'complete' })
    expect(review.redactions).toEqual([
      { start: 2, end: 10 },
      { start: 11, end: 19 },
    ])
  })

  it('fails closed when AI omits suggestions or quotes text that does not exist', () => {
    expect(suggestAgentReview(content, undefined).detectionStatus).toBe('failed')
    expect(suggestAgentReview(content, ['hallucination']).detectionStatus).toBe('failed')
    expect(suggestAgentReview(content, []).approved).toBe(false)
    expect(agentMessageContent({ content, metadata: {}, conversationType: 'IMPORTED' })).toBeNull()
  })

  it('preserves useful content and stores positions rather than another message', () => {
    const suggestion = suggestAgentReview(content, ['Client pays $2,000.'])
    const review = createAgentReview(content, { ...suggestion, approved: true }, 'reviewer')
    expect(JSON.stringify(review)).not.toContain('$2,000')
    expect(
      agentMessageContent({
        content,
        metadata: { agentReview: review },
        conversationType: 'IMPORTED',
      }),
    ).toBe('🚀 Build login. [Commercial details removed.] Ship Friday.')
    expect(review).toMatchObject({ reviewedById: 'reviewer', status: 'approved' })
  })

  it('blocks unapproved and edited messages, including edits which normalize to the same import hash', () => {
    const review = createAgentReview(content, { redactions: [], approved: true }, 'reviewer')
    expect(
      agentMessageContent({
        content: content + ' ',
        metadata: { agentReview: review },
        conversationType: 'IMPORTED',
      }),
    ).toBeNull()
    const pending = createAgentReview(content, { redactions: [], approved: false }, 'reviewer')
    expect(
      agentMessageContent({
        content,
        metadata: { agentReview: pending },
        conversationType: 'IMPORTED',
      }),
    ).toBeNull()
  })

  it('rejects invalid positions and merges overlapping or adjacent spans', () => {
    expect(() =>
      createAgentReview(
        content,
        { redactions: [{ start: 3, end: 999 }], approved: true },
        'reviewer',
      ),
    ).toThrow()
    const review = createAgentReview(
      'abcdef',
      {
        redactions: [
          { start: 2, end: 5 },
          { start: 1, end: 3 },
        ],
        approved: true,
      },
      'reviewer',
    )
    expect(review.redactions).toEqual([{ start: 1, end: 5 }])
    expect(
      agentMessageContent({
        content: 'abcdef',
        metadata: { agentReview: { ...review, redactions: [{ start: -1, end: 4 }] } },
        conversationType: 'IMPORTED',
      }),
    ).toBeNull()
  })

  it('does not restrict internal chat messages', () => {
    expect(agentMessageContent({ content, metadata: null, conversationType: 'PROJECT_CHAT' })).toBe(
      content,
    )
  })
})
