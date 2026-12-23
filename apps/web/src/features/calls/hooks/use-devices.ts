import { useState, useEffect, useCallback } from 'react'
import { toast } from 'sonner'
import {
  getHuddleDevicePreferenceKey,
  getStoredHuddleDevicePreferences,
  setStoredHuddleDevicePreference,
  type HuddleDeviceKind,
} from '../lib/huddle-preferences'
import { subscribeToMediaDeviceChanges } from '../lib/media-device-events'

interface MediaDeviceInfo {
  deviceId: string
  label: string
  kind: HuddleDeviceKind
}

interface SelectedDevices {
  mic: string
  speaker: string
  cam: string
}

interface UseDevicesReturn {
  mics: MediaDeviceInfo[]
  speakers: MediaDeviceInfo[]
  cams: MediaDeviceInfo[]
  selected: SelectedDevices
  select(kind: HuddleDeviceKind, id: string): void
}

export function useDevices(): UseDevicesReturn {
  const [mics, setMics] = useState<MediaDeviceInfo[]>([])
  const [speakers, setSpeakers] = useState<MediaDeviceInfo[]>([])
  const [cams, setCams] = useState<MediaDeviceInfo[]>([])
  const [selected, setSelected] = useState<SelectedDevices>(getStoredHuddleDevicePreferences)

  const enumerate = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return

    try {
      const devices = await navigator.mediaDevices.enumerateDevices()

      const toInfo = (d: globalThis.MediaDeviceInfo): MediaDeviceInfo => ({
        deviceId: d.deviceId,
        label: d.label || d.deviceId,
        kind: d.kind as HuddleDeviceKind,
      })

      setMics(devices.filter((d) => d.kind === 'audioinput').map(toInfo))
      setSpeakers(devices.filter((d) => d.kind === 'audiooutput').map(toInfo))
      setCams(devices.filter((d) => d.kind === 'videoinput').map(toInfo))
    } catch {
      toast.error('Could not enumerate media devices')
    }
  }, [])

  useEffect(() => {
    enumerate()

    return subscribeToMediaDeviceChanges(navigator.mediaDevices, enumerate)
  }, [enumerate])

  const select = useCallback((kind: HuddleDeviceKind, id: string) => {
    setStoredHuddleDevicePreference(kind, id)
    setSelected((prev) => {
      const storeKey = getHuddleDevicePreferenceKey(kind)
      return { ...prev, [storeKey]: id }
    })
  }, [])

  return { mics, speakers, cams, selected, select }
}
