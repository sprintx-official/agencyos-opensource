import { useLayoutEffect, useState, type RefObject } from 'react'

interface Point {
  top: number
  left: number
}

export function useClampToViewport(
  ref: RefObject<HTMLElement | null>,
  position: { x: number; y: number } | null,
  padding = 8,
): Point | null {
  const [adjusted, setAdjusted] = useState<Point | null>(null)

  const px = position?.x ?? null
  const py = position?.y ?? null

  useLayoutEffect(() => {
    if (!ref.current || px === null || py === null) {
      setAdjusted(null)
      return
    }
    const rect = ref.current.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    const left = Math.max(0, Math.min(px, vw - rect.width - padding))
    const top = Math.max(0, Math.min(py, vh - rect.height - padding))
    setAdjusted({ top, left })
  }, [ref, px, py, padding])

  return adjusted
}
