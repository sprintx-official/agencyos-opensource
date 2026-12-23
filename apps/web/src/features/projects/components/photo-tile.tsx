import type { CSSProperties, ReactNode } from 'react'

interface PhotoTileProps {
  src?: string | null
  alt: string
  className: string
  style?: CSSProperties
  children: ReactNode
}

export function PhotoTile({ src, alt, className, style, children }: PhotoTileProps) {
  if (src) return <img src={src} alt={alt} className={`${className} object-cover`} />
  return (
    <div className={className} style={style}>
      {children}
    </div>
  )
}
