import type { CallVideoBackgroundBlurRadius, CallVideoBackgroundPreference } from '@agencyos/types'
import { callVideoBackgroundPreferenceSchema } from '@agencyos/validation'

export type VideoBackgroundProcessorPreference =
  | { mode: 'none' }
  | { mode: 'blur'; blurRadius: CallVideoBackgroundBlurRadius }

interface VideoBackgroundOption {
  id: string
  label: string
  preference: CallVideoBackgroundPreference
  swatchClassName: string
}

const BLUR_OPTIONS: VideoBackgroundOption[] = [
  {
    id: 'blur-soft',
    label: 'Soft blur',
    preference: { version: 1, mode: 'blur', blurRadius: 12 },
    swatchClassName: 'bg-[radial-gradient(circle_at_30%_20%,#f8fafc_0,#cbd5e1_36%,#64748b_76%)]',
  },
  {
    id: 'blur',
    label: 'Blur',
    preference: { version: 1, mode: 'blur', blurRadius: 24 },
    swatchClassName: 'bg-[radial-gradient(circle_at_30%_20%,#e5e7eb_0,#94a3b8_28%,#334155_68%)]',
  },
  {
    id: 'blur-max',
    label: 'Max blur',
    preference: { version: 1, mode: 'blur', blurRadius: 36 },
    swatchClassName: 'bg-[radial-gradient(circle_at_30%_20%,#f1f5f9_0,#64748b_24%,#0f172a_72%)]',
  },
]

export const VIDEO_BACKGROUND_OPTIONS: VideoBackgroundOption[] = [
  {
    id: 'none',
    label: 'None',
    preference: { version: 1, mode: 'none' },
    swatchClassName: 'bg-zinc-900',
  },
  ...BLUR_OPTIONS,
]

export function resolveVideoBackgroundProcessorPreference(
  preference: CallVideoBackgroundPreference,
): VideoBackgroundProcessorPreference {
  if (preference.mode === 'none') return { mode: 'none' }
  return { mode: 'blur', blurRadius: preference.blurRadius }
}

export function getVideoBackgroundOptionId(preference: CallVideoBackgroundPreference): string {
  if (preference.mode === 'none') return 'none'
  return (
    BLUR_OPTIONS.find(
      (option) =>
        option.preference.mode === 'blur' && option.preference.blurRadius === preference.blurRadius,
    )?.id ?? 'blur'
  )
}

export function migrateStoredVideoBackgroundPreference(
  value: unknown,
): CallVideoBackgroundPreference {
  const current = callVideoBackgroundPreferenceSchema.safeParse(value)
  if (current.success) return current.data
  if (!value || typeof value !== 'object') return { version: 1, mode: 'none' }
  const legacy = value as Record<string, unknown>
  if (legacy.mode === 'none') return { version: 1, mode: 'none' }
  if (legacy.mode === 'blur') {
    const blurRadius = legacy.blurRadius ?? 24
    if (blurRadius === 12 || blurRadius === 24 || blurRadius === 36) {
      return { version: 1, mode: 'blur', blurRadius }
    }
  }
  return { version: 1, mode: 'none' }
}
