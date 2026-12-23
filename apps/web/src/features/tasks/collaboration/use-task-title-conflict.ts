import { useCallback, useEffect, useRef, useState } from 'react'

export interface TaskTitleConflictState {
  draft: string
  latest: string | null
  conflicted: boolean
  onFocus(): void
  onChange(value: string): void
  onRemoteTitle(value: string): void
  keepMine(): string
  useLatest(): string
  onBlur(): void
}

export function useTaskTitleConflict(
  initialTitle: string,
  setActiveField: (field: string | null) => void,
): TaskTitleConflictState {
  const [draft, setDraft] = useState(initialTitle)
  const [latest, setLatest] = useState<string | null>(null)
  const [conflicted, setConflicted] = useState(false)
  const draftRef = useRef(initialTitle)
  const latestRef = useRef<string | null>(null)
  const focusedRef = useRef(false)
  const dirtyRef = useRef(false)
  const conflictedRef = useRef(false)

  const updateDraft = useCallback((value: string) => {
    draftRef.current = value
    setDraft(value)
  }, [])

  const clearConflict = useCallback(() => {
    latestRef.current = null
    conflictedRef.current = false
    setLatest(null)
    setConflicted(false)
  }, [])

  const onRemoteTitle = useCallback(
    (value: string) => {
      if (value === draftRef.current) return
      if (!focusedRef.current || !dirtyRef.current) {
        updateDraft(value)
        dirtyRef.current = false
        clearConflict()
        return
      }
      latestRef.current = value
      conflictedRef.current = true
      setLatest(value)
      setConflicted(true)
    },
    [clearConflict, updateDraft],
  )

  useEffect(() => onRemoteTitle(initialTitle), [initialTitle, onRemoteTitle])

  return {
    draft,
    latest,
    conflicted,
    onFocus: () => {
      focusedRef.current = true
      setActiveField('title')
    },
    onChange: (value) => {
      dirtyRef.current = true
      updateDraft(value)
    },
    onRemoteTitle,
    keepMine: () => {
      dirtyRef.current = false
      clearConflict()
      return draftRef.current
    },
    useLatest: () => {
      const value = latestRef.current ?? draftRef.current
      updateDraft(value)
      dirtyRef.current = false
      clearConflict()
      return value
    },
    onBlur: () => {
      focusedRef.current = false
      if (!conflictedRef.current) dirtyRef.current = false
      setActiveField(null)
    },
  }
}
