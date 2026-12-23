import React from 'react'

export function Svg({
  size = 14,
  cls = '',
  stroke = 2,
  children,
}: {
  size?: number
  cls?: string
  stroke?: number
  children: React.ReactNode
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cls}
    >
      {children}
    </svg>
  )
}
