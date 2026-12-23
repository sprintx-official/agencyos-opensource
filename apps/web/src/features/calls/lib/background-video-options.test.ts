import { describe, expect, it } from 'vitest'
import {
  VIDEO_BACKGROUND_OPTIONS,
  migrateStoredVideoBackgroundPreference,
} from './background-video-options'

describe('video background options', () => {
  it('offers only choices that need no downloaded asset', () => {
    expect(VIDEO_BACKGROUND_OPTIONS.map((option) => option.preference.mode)).toEqual([
      'none',
      'blur',
      'blur',
      'blur',
    ])
  })

  it('migrates legacy blur', () => {
    expect(migrateStoredVideoBackgroundPreference({ mode: 'blur' })).toEqual({
      version: 1,
      mode: 'blur',
      blurRadius: 24,
    })
  })

  it('turns a stored image background into none', () => {
    expect(
      migrateStoredVideoBackgroundPreference({ version: 1, mode: 'image', imageId: 'office' }),
    ).toEqual({ version: 1, mode: 'none' })
  })
})
