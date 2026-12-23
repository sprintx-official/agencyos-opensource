import type { ReactNode } from 'react'

interface ThreadConnectedBodyProps {
  hasReplies: boolean
  children: ReactNode
}

export function ThreadConnectedBody({ hasReplies, children }: ThreadConnectedBodyProps) {
  return (
    <div className="relative" data-thread-connected-body>
      {hasReplies && (
        <span
          aria-hidden="true"
          data-testid="thread-connector"
          className="pointer-events-none absolute -left-[30px] top-4 bottom-[18px] w-[34px] rounded-bl-xl border-b border-l border-border"
        />
      )}
      {children}
    </div>
  )
}
