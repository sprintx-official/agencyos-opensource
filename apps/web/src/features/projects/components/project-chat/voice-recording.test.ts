import { describe, expect, it } from 'vitest'
import { voiceFileName } from './voice-recording'

describe('voiceFileName', () => {
  it('names MP4 recordings .m4a', () => {
    expect(voiceFileName('audio/mp4;codecs=mp4a.40.2', 1)).toBe('voice-1.m4a')
    expect(voiceFileName('audio/mp4', 2)).toBe('voice-2.m4a')
  })

  it('keeps .webm for WebM recordings', () => {
    expect(voiceFileName('audio/webm;codecs=opus', 3)).toBe('voice-3.webm')
  })
})
