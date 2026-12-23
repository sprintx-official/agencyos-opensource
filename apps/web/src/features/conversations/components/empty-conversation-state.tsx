export function EmptyConversationState() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4">
      <div className="w-16 h-16 rounded-2xl bg-warm border border-border flex items-center justify-center">
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          className="text-muted"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      </div>
      <div className="text-center">
        <p
          className="text-xl text-ink mb-1"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Select a conversation
        </p>
        <p className="text-sm text-muted">Choose a conversation from the left to view messages.</p>
      </div>
    </div>
  )
}
