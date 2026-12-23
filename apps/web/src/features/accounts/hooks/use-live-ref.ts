import { useEffect, useRef } from 'react'

// Lets memoised column defs read fresh props without changing identity (a new columns array remounts every cell).
export function useLiveRef<T>(value: T) {
  const ref = useRef(value)
  useEffect(() => {
    ref.current = value
  })
  return ref
}
