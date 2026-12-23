import type { CSSProperties } from 'react'

export function popoverStyle(anchorName: string, offset: number): CSSProperties {
  return {
    positionAnchor: anchorName,
    '--popover-offset': `${offset}px`,
  } as CSSProperties
}
