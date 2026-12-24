interface Props {
  disabled?: boolean
  onStart: () => void
}

export function ComposerVoiceButton({ disabled, onStart }: Props) {
  return (
    <button
      data-manage="conversations"
      type="button"
      onClick={onStart}
      className="p-1.5 text-muted hover:text-ink transition-colors rounded-md hover:bg-surface"
      title="Record voice message"
      disabled={disabled}
    >
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
        />
      </svg>
    </button>
  )
}
