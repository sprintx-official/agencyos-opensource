import { useEffect, useRef } from 'react'

function isTypingTarget(el: EventTarget | null): boolean {
  if (!el || !(el instanceof Element)) return false
  const tag = (el as Element).tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA') return true
  if ((el as HTMLElement).isContentEditable) return true
  return false
}

export function usePushToTalk(
  enabled: boolean,
  micOn: boolean,
  setMicTemporarily: (on: boolean) => void,
): void {
  const heldRef = useRef(false)
  const micOnRef = useRef(micOn)
  micOnRef.current = micOn

  useEffect(() => {
    if (!enabled) return

    const release = () => {
      if (!heldRef.current) return
      heldRef.current = false
      setMicTemporarily(false)
    }

    const handleDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return
      if (isTypingTarget(e.target)) return
      e.preventDefault()
      if (heldRef.current || micOnRef.current) return
      heldRef.current = true
      setMicTemporarily(true)
    }

    const handleUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || !heldRef.current) return
      e.preventDefault()
      release()
    }

    window.addEventListener('keydown', handleDown)
    window.addEventListener('keyup', handleUp)
    window.addEventListener('blur', release)

    return () => {
      window.removeEventListener('keydown', handleDown)
      window.removeEventListener('keyup', handleUp)
      window.removeEventListener('blur', release)
      release()
    }
  }, [enabled, setMicTemporarily])
}
