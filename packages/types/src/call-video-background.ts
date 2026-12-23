export const CALL_VIDEO_BACKGROUND_BLUR_RADII = [12, 24, 36] as const

export type CallVideoBackgroundBlurRadius = (typeof CALL_VIDEO_BACKGROUND_BLUR_RADII)[number]

export type CallVideoBackgroundPreference =
  | { version: 1; mode: 'none' }
  | { version: 1; mode: 'blur'; blurRadius: CallVideoBackgroundBlurRadius }
