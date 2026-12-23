const ROWS = [
  { name: 'w-24', lines: ['w-[62%]'] },
  { name: 'w-32', lines: ['w-[78%]', 'w-[45%]'] },
  { name: 'w-20', lines: ['w-[35%]'] },
  { name: 'w-28', lines: ['w-[70%]', 'w-[82%]', 'w-[28%]'] },
  { name: 'w-24', lines: ['w-[52%]'] },
]

export function ChatMessageListSkeleton() {
  return (
    <div role="status" aria-label="Loading messages" className="flex flex-col gap-5 py-4">
      {ROWS.map((row, i) => (
        <div
          key={i}
          className="flex gap-3 px-5 motion-safe:animate-message-in"
          style={{ animationDelay: `${i * 60}ms`, animationFillMode: 'backwards' }}
        >
          <div className="skeleton-shimmer h-9 w-9 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-2 pt-0.5">
            <div className="flex items-center gap-2">
              <div className={`skeleton-shimmer h-3 rounded-full ${row.name}`} />
              <div className="skeleton-shimmer h-2.5 w-10 rounded-full opacity-60" />
            </div>
            {row.lines.map((line, j) => (
              <div key={j} className={`skeleton-shimmer h-3 rounded-full ${line}`} />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
