import type { ImportState, ImportAction } from '../types'

interface ImportSuccessProps {
  state: ImportState
  dispatch: React.Dispatch<ImportAction>
  onDone?: (importedConversationId: string | null, importedAccountId: string | null) => void
}

export function ImportSuccess({ state, dispatch, onDone }: ImportSuccessProps) {
  const isAppend = state.appendMode
  const heading = isAppend ? 'Messages Added' : 'Import Complete'

  return (
    <div className="flex flex-col items-center justify-center py-16 text-center space-y-6">
      <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center">
        <svg
          width="36"
          height="36"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#16a34a"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </div>
      <div className="space-y-2">
        <h2
          className="text-3xl text-ink"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          {heading}
        </h2>
        <p className="text-muted text-sm">
          {isAppend ? (
            <>
              Added{' '}
              <span className="font-semibold text-ink">
                {state.importedCount} message{state.importedCount !== 1 ? 's' : ''}
              </span>{' '}
              to the conversation.
            </>
          ) : (
            <>
              Successfully imported{' '}
              <span className="font-semibold text-ink">
                {state.importedCount} message{state.importedCount !== 1 ? 's' : ''}
              </span>
              {state.accountHandle ? <> for @{state.accountHandle}</> : null}.
            </>
          )}
        </p>
      </div>
      <div className="flex items-center gap-3">
        {!isAppend && (
          <button
            type="button"
            onClick={() => dispatch({ type: 'RESET' })}
            className="text-sm text-muted hover:text-ink px-5 py-2.5 rounded-lg hover:bg-warm border border-border transition-colors"
          >
            Import Another
          </button>
        )}
        {onDone && (
          <button
            type="button"
            onClick={() => onDone(state.importedConversationId, state.importedAccountId)}
            className="text-sm text-surface bg-ink hover:bg-accent px-5 py-2.5 rounded-lg transition-colors"
          >
            {state.importedConversationId ? 'Open conversation' : 'Done'}
          </button>
        )}
      </div>
    </div>
  )
}
