import { safeLocalStateStorage } from '../../../shared/lib/web-storage'
import type { CallVideoBackgroundPreference } from '@agencyos/types'
import { migrateStoredVideoBackgroundPreference } from './background-video-options'
import { parseHuddleViewMode, type HuddleViewMode } from './huddle-stage'

export type HuddleDeviceKind = 'audioinput' | 'audiooutput' | 'videoinput'

interface HuddleDevicePreferences {
  mic: string
  speaker: string
  cam: string
}

const DEVICE_STORAGE_KEYS: Record<HuddleDeviceKind, string> = {
  audioinput: 'huddle.mic',
  audiooutput: 'huddle.spk',
  videoinput: 'huddle.cam',
}

const DEVICE_PREF_KEYS: Record<HuddleDeviceKind, keyof HuddleDevicePreferences> = {
  audioinput: 'mic',
  audiooutput: 'speaker',
  videoinput: 'cam',
}

const PTT_STORAGE_KEY = 'huddle.ptt'
const NOISE_CANCELLATION_STORAGE_KEY = 'huddle.noiseCancellation'
const VIDEO_BACKGROUND_STORAGE_KEY = 'huddle.videoBackground'

function readPreference(key: string): string {
  const value = safeLocalStateStorage.getItem(key)
  return typeof value === 'string' ? value : ''
}

export function getStoredHuddleDevicePreferences(): HuddleDevicePreferences {
  return {
    mic: readPreference(DEVICE_STORAGE_KEYS.audioinput),
    speaker: readPreference(DEVICE_STORAGE_KEYS.audiooutput),
    cam: readPreference(DEVICE_STORAGE_KEYS.videoinput),
  }
}

export function getHuddleDevicePreferenceKey(
  kind: HuddleDeviceKind,
): keyof HuddleDevicePreferences {
  return DEVICE_PREF_KEYS[kind]
}

export function setStoredHuddleDevicePreference(kind: HuddleDeviceKind, deviceId: string): void {
  safeLocalStateStorage.setItem(DEVICE_STORAGE_KEYS[kind], deviceId)
}

export function getStoredPushToTalkEnabled(): boolean {
  return readPreference(PTT_STORAGE_KEY) === 'true'
}

export function setStoredPushToTalkEnabled(enabled: boolean): void {
  safeLocalStateStorage.setItem(PTT_STORAGE_KEY, String(enabled))
}

export function getStoredNoiseCancellationEnabled(): boolean {
  return readPreference(NOISE_CANCELLATION_STORAGE_KEY) !== 'false'
}

export function setStoredNoiseCancellationEnabled(enabled: boolean): void {
  safeLocalStateStorage.setItem(NOISE_CANCELLATION_STORAGE_KEY, String(enabled))
}

export function getStoredVideoBackgroundPreference(): CallVideoBackgroundPreference {
  const raw = readPreference(VIDEO_BACKGROUND_STORAGE_KEY)
  if (!raw) return { version: 1, mode: 'none' }
  try {
    return migrateStoredVideoBackgroundPreference(JSON.parse(raw) as unknown)
  } catch {
    return { version: 1, mode: 'none' }
  }
}

export function setStoredVideoBackgroundPreference(
  preference: CallVideoBackgroundPreference,
): void {
  safeLocalStateStorage.setItem(VIDEO_BACKGROUND_STORAGE_KEY, JSON.stringify(preference))
}

const VIEW_MODE_STORAGE_KEY = 'huddle.viewMode'

export function getStoredHuddleViewMode(): HuddleViewMode {
  return parseHuddleViewMode(readPreference(VIEW_MODE_STORAGE_KEY))
}

export function setStoredHuddleViewMode(mode: HuddleViewMode): void {
  safeLocalStateStorage.setItem(VIEW_MODE_STORAGE_KEY, mode)
}
