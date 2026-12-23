import { useImportFlow } from './hooks/use-import-flow'
import { ContextBar } from './components/context-bar'
import { NoiseBanner } from './components/noise-banner'
import { ImportMessageReview } from './components/import-message-review'
import { ImportAccountSection } from './components/import-account-section'
import { OpportunitySection } from './components/opportunity-section'
import { ImportSuccess } from './components/import-success'
import { RawContentSection } from './components/raw-content-section'
import { DetectedGigBadge } from './components/detected-gig-badge'
import { TeamMemberMapping } from './components/team-member-mapping'
import { ReviewFooterActions } from './components/review-footer-actions'
import type { ParsedMessageWithDup } from './types'

interface ImportChatProps {
  conversationId?: string | null
  mode?: 'append' | 'reparse' | null
  onDone?: (importedConversationId: string | null, importedAccountId: string | null) => void
}

export function ImportChat({ conversationId, mode, onDone }: ImportChatProps = {}) {
  const {
    state,
    dispatch,
    parseMutation,
    importMutation,
    participants,
    alreadyImported,
    newMessages,
    accounts,
    effectiveConvId,
    teamMembers,
    teamParticipants,
    processWhatsAppZip,
  } = useImportFlow({ conversationId, mode })

  if (state.phase === 'success') {
    return <ImportSuccess state={state} dispatch={dispatch} onDone={onDone} />
  }

  const firstNewIdx = state.messages.findIndex((m: ParsedMessageWithDup) => !m._duplicate)

  return (
    <div className="space-y-6">
      <ContextBar state={state} />

      <RawContentSection
        state={state}
        dispatch={dispatch}
        parseMutation={parseMutation}
        processWhatsAppZip={processWhatsAppZip}
      />

      {state.phase === 'review' && (
        <>
          <p className="text-sm text-ink/80">
            <span className="font-semibold text-ink">{state.messages.length}</span> messages found
            {state.messages.some((m) => m._duplicate) && (
              <>
                {' '}
                —{' '}
                <span className="text-muted">
                  {alreadyImported.length} already imported, {newMessages.length} new
                </span>
              </>
            )}
          </p>

          <NoiseBanner noise={state.noise} noiseOpen={state.noiseOpen} dispatch={dispatch} />

          {!state.appendMode && (
            <ImportAccountSection state={state} dispatch={dispatch} accounts={accounts} />
          )}

          {!state.reparseConversationId && <OpportunitySection state={state} dispatch={dispatch} />}

          <DetectedGigBadge detectedGig={state.detectedGig} isPromoted={state.isPromoted} />

          <TeamMemberMapping
            teamParticipants={teamParticipants}
            teamMembers={teamMembers}
            teamMemberMappings={state.teamMemberMappings}
            dispatch={dispatch}
          />

          <ImportMessageReview
            state={state}
            dispatch={dispatch}
            participants={participants}
            firstNewIdx={firstNewIdx}
          />

          <ReviewFooterActions
            state={state}
            dispatch={dispatch}
            importMutation={importMutation}
            newMessagesCount={newMessages.length}
            effectiveConvId={effectiveConvId}
          />
        </>
      )}
    </div>
  )
}
