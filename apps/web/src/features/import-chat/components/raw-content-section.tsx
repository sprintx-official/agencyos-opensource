import { inputClass } from '@/shared/lib/constants'
import { Spinner } from '@/shared/components/spinner'
import type { useImportFlow } from '../hooks/use-import-flow'
import type { ImportState, ImportAction } from '../types'

interface RawContentSectionProps {
  state: ImportState
  dispatch: React.Dispatch<ImportAction>
  parseMutation: ReturnType<typeof useImportFlow>['parseMutation']
  processWhatsAppZip: (file: File) => void
}

export function RawContentSection({
  state,
  dispatch,
  parseMutation,
  processWhatsAppZip,
}: RawContentSectionProps) {
  const lineCount = state.rawContent.split('\n').length

  return (
    <>
      {state.phase === 'paste' ? (
        <div className="space-y-4">
          {!state.reparseConversationId && (
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-1 bg-warm rounded-lg p-1 w-fit">
                {(['FIVERR', 'WHATSAPP'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => dispatch({ type: 'SET_PLATFORM', payload: p })}
                    disabled={parseMutation.isPending}
                    className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                      state.platform === p
                        ? 'bg-white text-ink shadow-sm'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    {p === 'FIVERR' ? 'Fiverr' : 'WhatsApp'}
                  </button>
                ))}
              </div>
              {state.platform === 'WHATSAPP' && (
                <label
                  className={`text-xs text-ink/80 underline underline-offset-2 cursor-pointer ${parseMutation.isPending ? 'opacity-40 pointer-events-none' : 'hover:text-ink'}`}
                >
                  <input
                    type="file"
                    accept=".zip,application/zip"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) processWhatsAppZip(f)
                      e.target.value = ''
                    }}
                  />
                  Or upload exported .zip (with media)
                </label>
              )}
            </div>
          )}
          <textarea
            value={state.rawContent}
            onChange={(e) => dispatch({ type: 'SET_RAW_CONTENT', payload: e.target.value })}
            placeholder={
              state.appendMode
                ? 'Paste new chat content to add to this conversation...\n\nTip: Copy only the new portion you want to append. Existing messages will be detected and skipped.'
                : state.platform === 'WHATSAPP'
                  ? 'Paste your WhatsApp chat here...\n\nWorks with an exported .txt (chat → contact/group name → Export chat → Without media) or messages copied from WhatsApp Web/Desktop.'
                  : 'Paste your Fiverr chat export here...\n\nTip: Copy the full conversation from the Fiverr inbox and paste it here.'
            }
            rows={14}
            className={inputClass + ' resize-none font-mono text-xs leading-relaxed'}
          />
          <button
            type="button"
            onClick={() => parseMutation.mutate(undefined)}
            disabled={parseMutation.isPending || !state.rawContent.trim()}
            className="flex items-center gap-2 bg-ink text-surface text-sm font-medium px-5 py-2.5 rounded-lg hover:bg-accent transition-colors disabled:opacity-40"
          >
            {parseMutation.isPending ? (
              <>
                <Spinner size="sm" />
                Parsing...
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
                  <polyline points="23 4 23 10 17 10" />
                  <polyline points="1 20 1 14 7 14" />
                  <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
                </svg>
                Parse Messages
              </>
            )}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => dispatch({ type: 'TOGGLE_PASTE_EXPANDED' })}
          className="w-full text-left bg-white border border-border rounded-xl px-5 py-3 text-sm text-muted hover:bg-warm transition-colors"
        >
          Pasted {lineCount} lines
          <span className="ml-2 text-ink/60 underline underline-offset-2">
            {state.pasteExpanded ? 'Collapse' : 'Edit'}
          </span>
        </button>
      )}

      {state.phase === 'review' && state.pasteExpanded && (
        <div className="space-y-3">
          <textarea
            value={state.rawContent}
            onChange={(e) => dispatch({ type: 'SET_RAW_CONTENT', payload: e.target.value })}
            rows={10}
            className={inputClass + ' resize-none font-mono text-xs leading-relaxed'}
          />
          <button
            type="button"
            onClick={() => {
              parseMutation.mutate(undefined)
              dispatch({ type: 'SET_PASTE_EXPANDED', payload: false })
            }}
            disabled={parseMutation.isPending}
            className="flex items-center gap-2 bg-ink text-surface text-sm font-medium px-4 py-1.5 rounded-lg hover:bg-accent transition-colors disabled:opacity-40"
          >
            {parseMutation.isPending ? (
              <>
                <Spinner size="sm" /> Re-parsing...
              </>
            ) : (
              'Re-parse'
            )}
          </button>
        </div>
      )}
    </>
  )
}
