import { describe, expect, it } from 'vitest'
import { parseHuddleParticipantMetadata } from './huddle-participant-metadata'

describe('huddle participant metadata parsing', () => {
  it('reads host/admin flags from valid LiveKit participant metadata', () => {
    expect(parseHuddleParticipantMetadata('{"isHuddleStarter":true,"isAdmin":true}')).toEqual({
      isHuddleStarter: true,
      isAdmin: true,
    })
  })

  it('ignores malformed or non-object participant metadata', () => {
    expect(parseHuddleParticipantMetadata('not-json')).toEqual({})
    expect(parseHuddleParticipantMetadata('null')).toEqual({})
    expect(parseHuddleParticipantMetadata('"host"')).toEqual({})
    expect(parseHuddleParticipantMetadata('[{"isAdmin":true}]')).toEqual({})
  })

  it('does not treat truthy non-boolean metadata values as permissions', () => {
    expect(parseHuddleParticipantMetadata('{"isHuddleStarter":"true","isAdmin":1}')).toEqual({})
  })
})
