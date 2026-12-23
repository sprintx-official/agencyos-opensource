import { describe, expect, it } from 'vitest'
import { getHuddleStageLayout, parseHuddleViewMode } from './huddle-stage'

const base = {
  localId: 'me',
  pinnedIds: new Set<string>(),
  focusedId: null,
  activeSpeakerId: null,
  previousStageId: null,
}

describe('getHuddleStageLayout', () => {
  it('puts the other person on stage and floats yourself in a 1:1 call', () => {
    expect(getHuddleStageLayout({ ...base, participantIds: ['me', 'ali'] })).toEqual({
      stageId: 'ali',
      stripIds: [],
      floatingSelfId: 'me',
    })
  })

  it('never puts yourself on stage just because you are talking', () => {
    const layout = getHuddleStageLayout({
      ...base,
      participantIds: ['me', 'ali', 'sara'],
      activeSpeakerId: 'me',
      previousStageId: 'sara',
    })
    expect(layout.stageId).toBe('sara')
    expect(layout.stripIds).toEqual(['me', 'ali'])
  })

  it('follows whoever is speaking in a group call', () => {
    const layout = getHuddleStageLayout({
      ...base,
      participantIds: ['me', 'ali', 'sara'],
      activeSpeakerId: 'sara',
    })
    expect(layout).toEqual({ stageId: 'sara', stripIds: ['me', 'ali'], floatingSelfId: null })
  })

  it('lets a clicked tile and then a pinned tile win over the speaker', () => {
    const input = {
      ...base,
      participantIds: ['me', 'ali', 'sara'],
      activeSpeakerId: 'sara',
      pinnedIds: new Set(['ali']),
    }
    expect(getHuddleStageLayout(input).stageId).toBe('ali')
    expect(getHuddleStageLayout({ ...input, focusedId: 'me' }).stageId).toBe('me')
  })

  it('shows yourself on stage when you are alone', () => {
    expect(getHuddleStageLayout({ ...base, participantIds: ['me'] })).toEqual({
      stageId: 'me',
      stripIds: [],
      floatingSelfId: null,
    })
  })
})

describe('parseHuddleViewMode', () => {
  it('defaults to speaker view', () => {
    expect(parseHuddleViewMode(null)).toBe('speaker')
    expect(parseHuddleViewMode('nonsense')).toBe('speaker')
    expect(parseHuddleViewMode('grid')).toBe('grid')
  })
})
