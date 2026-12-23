import { describe, expect, it } from 'vitest'
import { buildParticipantMappings } from './use-import-flow.helpers'
import type { DetectResult, ParsedMessageWithDup } from '../types'

const messages: ParsedMessageWithDup[] = [
  {
    senderName: 'Historical sender',
    senderType: 'TEAM_MEMBER',
    content: 'Historical message',
    sentAt: null,
    confidence: 'HIGH',
    platform: 'WHATSAPP',
  },
]
const detected: DetectResult = {
  isNew: false,
  handle: 'historical',
  accountContact: null,
  account: null,
  conversation: null,
  proTier: null,
  participantMappings: {
    'Historical sender': { type: 'TEAM_MEMBER', id: 'previous-active-user' },
  },
}

describe('import participant selection', () => {
  it('submits the selected inactive user instead of a previously detected mapping', () => {
    expect(
      buildParticipantMappings(['Historical sender'], messages, detected, {
        'Historical sender': 'selected-inactive-user',
      }),
    ).toEqual({ 'Historical sender': { type: 'TEAM_MEMBER', id: 'selected-inactive-user' } })
  })

  it('preserves detected mappings when no picker selection was made', () => {
    expect(buildParticipantMappings(['Historical sender'], messages, detected, {})).toEqual({
      'Historical sender': { type: 'TEAM_MEMBER', id: 'previous-active-user' },
    })
  })

  it('does not restore a detected mapping after the user clears the picker', () => {
    expect(
      buildParticipantMappings(['Historical sender'], messages, detected, {
        'Historical sender': '',
      }),
    ).toEqual({ 'Historical sender': { type: 'TEAM_MEMBER', id: null } })
  })
})
