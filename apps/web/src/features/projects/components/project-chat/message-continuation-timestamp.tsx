interface MessageContinuationTimestampProps {
  sentAt: string
}

export function MessageContinuationTimestamp({ sentAt }: MessageContinuationTimestampProps) {
  const date = new Date(sentAt)
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

  return (
    <div className="w-9 shrink-0" aria-hidden>
      <span className="flex h-full items-center justify-center whitespace-nowrap text-[10px] text-muted/50 opacity-0 transition-opacity group-hover:opacity-100 tabular-nums">
        <span title={date.toLocaleString()}>{time}</span>
      </span>
    </div>
  )
}
