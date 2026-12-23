import { useCallback, useRef, useState } from 'react'

interface Opts {
  initial: number
  min: number
  max: number
  side: 'left' | 'right'
}

// `side` is the handle edge: a left-column handle grows with +dx, a right-column one with -dx.
export function useResizableColumn({ initial, min, max, side }: Opts) {
  const [width, setWidth] = useState(initial)
  const startX = useRef(0)
  const startW = useRef(0)

  const onHandleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      startX.current = e.clientX
      startW.current = width
      const onMove = (ev: MouseEvent) => {
        const dx = ev.clientX - startX.current
        const delta = side === 'left' ? dx : -dx
        setWidth(Math.min(max, Math.max(min, startW.current + delta)))
      }
      const onUp = () => {
        document.removeEventListener('mousemove', onMove)
        document.removeEventListener('mouseup', onUp)
        document.body.style.userSelect = ''
        document.body.style.cursor = ''
      }
      document.addEventListener('mousemove', onMove)
      document.addEventListener('mouseup', onUp)
      document.body.style.userSelect = 'none'
      document.body.style.cursor = 'col-resize'
    },
    [width, min, max, side],
  )

  return { width, onHandleMouseDown }
}
