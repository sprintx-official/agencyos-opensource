import { describe, expect, it } from 'vitest'
import {
  callVideoBackgroundPreferenceSchema,
  updateCallVideoBackgroundPreferenceSchema,
} from './call-video-background'

describe('call video background preference', () => {
  it.each([
    { version: 1, mode: 'none' },
    { version: 1, mode: 'blur', blurRadius: 12 },
    { version: 1, mode: 'blur', blurRadius: 24 },
    { version: 1, mode: 'blur', blurRadius: 36 },
  ])('accepts $mode preference', (preference) => {
    expect(callVideoBackgroundPreferenceSchema.parse(preference)).toEqual(preference)
  })

  it.each([
    { version: 1, mode: 'blur', blurRadius: 10 },
    { version: 1, mode: 'image', imageId: 'studio' },
    { version: 2, mode: 'none' },
    { mode: 'none' },
  ])('rejects unsupported preference %#', (preference) => {
    expect(callVideoBackgroundPreferenceSchema.safeParse(preference).success).toBe(false)
  })

  it('requires the preference request envelope', () => {
    expect(
      updateCallVideoBackgroundPreferenceSchema.parse({
        preference: { version: 1, mode: 'none' },
      }),
    ).toEqual({ preference: { version: 1, mode: 'none' } })
    expect(updateCallVideoBackgroundPreferenceSchema.safeParse({}).success).toBe(false)
  })
})
