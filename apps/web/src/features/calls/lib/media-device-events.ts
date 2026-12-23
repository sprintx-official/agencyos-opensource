interface MediaDeviceEventSource {
  addEventListener?: (type: 'devicechange', listener: () => void) => void
  removeEventListener?: (type: 'devicechange', listener: () => void) => void
}

export function subscribeToMediaDeviceChanges(
  target: MediaDeviceEventSource | null | undefined,
  listener: () => void,
): () => void {
  if (
    typeof target?.addEventListener !== 'function' ||
    typeof target.removeEventListener !== 'function'
  ) {
    return () => {}
  }

  try {
    target.addEventListener('devicechange', listener)
  } catch {
    return () => {}
  }

  return () => {
    try {
      target.removeEventListener?.('devicechange', listener)
    } catch {
      // Device event cleanup should not interrupt closing the call settings surface.
    }
  }
}
