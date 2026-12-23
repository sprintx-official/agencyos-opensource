import { Spinner } from '@/shared/components/spinner'
import type { useImportFlow } from '../hooks/use-import-flow'
import type { ImportState, ImportAction } from '../types'

interface ReviewFooterActionsProps {
  state: ImportState
  dispatch: React.Dispatch<ImportAction>
  importMutation: ReturnType<typeof useImportFlow>['importMutation']
  newMessagesCount: number
  effectiveConvId: string | null | undefined
}

export function ReviewFooterActions({
  state,
  dispatch,
  importMutation,
  newMessagesCount,
  effectiveConvId,
}: ReviewFooterActionsProps) {
  return (
    <div className="flex items-center justify-end gap-3 pt-2">
      <button
        type="button"
        onClick={() => {
          dispatch({ type: 'SET_PHASE', payload: 'paste' })
          dispatch({ type: 'SET_PASTE_EXPANDED', payload: false })
        }}
        className="text-sm text-muted hover:text-ink px-4 py-2.5 rounded-lg hover:bg-warm transition-colors"
      >
        Back
      </button>
      <button
        type="button"
        onClick={() => importMutation.mutate()}
        disabled={
          importMutation.isPending ||
          state.messages.length === 0 ||
          (newMessagesCount === 0 && !effectiveConvId) ||
          (state.createOpportunity &&
            (!state.opportunityTitle.trim() || !state.opportunityDescription.trim()))
        }
        className="flex items-center gap-2 bg-ink text-surface text-sm font-medium px-6 py-2.5 rounded-lg hover:bg-accent transition-colors disabled:opacity-40"
      >
        {importMutation.isPending ? (
          <>
            <Spinner size="sm" />
            Importing...
          </>
        ) : (
          <>
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            {state.createOpportunity
              ? 'Import & create opportunity'
              : newMessagesCount === 0
                ? 'Update Mappings'
                : `Import ${newMessagesCount} Messages`}
          </>
        )}
      </button>
    </div>
  )
}
