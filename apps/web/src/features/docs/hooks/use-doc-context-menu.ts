import { useState, useCallback } from 'react'
import type { DocInfo } from '@agencyos/types'

export function useDocContextMenu() {
  const [target, setTarget] = useState<{
    doc: DocInfo
    position: { x: number; y: number }
  } | null>(null)

  const open = useCallback((doc: DocInfo, e: React.MouseEvent) => {
    e.preventDefault()
    setTarget({ doc, position: { x: e.clientX, y: e.clientY } })
  }, [])

  const close = useCallback(() => setTarget(null), [])

  return { target, open, close }
}
