import { useCallback, useEffect, useState } from 'react'

export function ThreadMainChatOption({
  checked,
  onChange,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex items-center gap-2 px-3 pb-2 text-xs text-muted">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-3.5 w-3.5 rounded border-border accent-ink"
      />
      Also send to main chat
    </label>
  )
}

export function useThreadMainChatOption<T extends { alsoSendToMain?: boolean }>(
  parentMessageId: string | undefined,
  onSend: (data: T) => Promise<{ ok: boolean }>,
) {
  const [alsoSendToMain, setAlsoSendToMain] = useState(false)
  const resetAlsoSendToMain = useCallback(() => setAlsoSendToMain(false), [])
  const handleAuxiliarySend = useCallback(
    async (data: T) => {
      const result = await onSend({
        ...data,
        alsoSendToMain: parentMessageId && alsoSendToMain ? true : undefined,
      })
      if (result.ok) resetAlsoSendToMain()
      return result
    },
    [alsoSendToMain, onSend, parentMessageId, resetAlsoSendToMain],
  )

  useEffect(resetAlsoSendToMain, [parentMessageId, resetAlsoSendToMain])

  return {
    alsoSendToMain,
    setAlsoSendToMain,
    resetAlsoSendToMain,
    handleAuxiliarySend,
  }
}
