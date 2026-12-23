import { getAvatarColor, getInitials } from '@/shared/lib/utils'
import { Mask } from '@/shared/components/money'
import { SelectMenu } from '@/shared/components/select-menu'
import type { ParsedMessage } from '@agencyos/types'
import type { ParsedMessageWithDup, ImportAction } from '../types'
import { AgentReview } from './agent-review'

function SystemCardRow({ msg }: { msg: ParsedMessage }) {
  if (msg.systemCardType) {
    return (
      <div className="bg-warm rounded-lg px-3 py-2 space-y-1">
        {msg.systemCardType === 'VIDEO_CALL' ? (
          <p className="text-sm text-ink">
            Video Call{msg.systemCardData?.duration ? ` -- ${msg.systemCardData.duration}` : ''}
            {msg.systemCardData?.hasRecording === 'true' && (
              <span className="text-muted text-xs ml-2">Recording available</span>
            )}
          </p>
        ) : (
          <>
            {msg.systemCardData?.price && (
              <p className="text-sm font-semibold text-ink">
                <Mask>{msg.systemCardData.price}</Mask>
              </p>
            )}
            {msg.systemCardData?.description && (
              <p className="text-xs text-muted">{msg.systemCardData.description}</p>
            )}
            <div className="flex items-center gap-2 flex-wrap">
              {msg.systemCardData?.delivery && (
                <span className="text-[10px] text-muted bg-surface px-1.5 py-0.5 rounded border border-border">
                  {msg.systemCardData.delivery}
                </span>
              )}
              {msg.systemCardData?.weeklyLimit && (
                <span className="text-[10px] text-muted bg-surface px-1.5 py-0.5 rounded border border-border">
                  {msg.systemCardData.weeklyLimit}
                </span>
              )}
            </div>
          </>
        )}
      </div>
    )
  }
  return (
    <p className="text-sm text-ink/80 leading-relaxed whitespace-pre-wrap break-words">
      {msg.content}
    </p>
  )
}

interface MessageRowProps {
  msg: ParsedMessageWithDup
  idx: number
  messages: ParsedMessageWithDup[]
  participants: string[]
  senderOverrides: Record<number, string>
  attachmentFiles: Record<string, File>
  dispatch: React.Dispatch<ImportAction>
  firstNewIdx: number
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return ''
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

export function MessageRow({
  msg,
  idx,
  messages: _messages,
  participants,
  senderOverrides,
  attachmentFiles,
  dispatch,
  firstNewIdx,
}: MessageRowProps) {
  const isDuplicate = msg._duplicate
  const effectiveSender = senderOverrides[idx] || msg.senderName

  return (
    <div className={`px-5 py-4 ${isDuplicate ? 'opacity-40' : ''}`}>
      {idx === firstNewIdx && idx > 0 && (
        <div className="flex items-center gap-3 mb-4 -mt-1">
          <div className="flex-1 h-px bg-green-300" />
          <span className="text-[10px] font-medium text-green-600 uppercase tracking-wider">
            New messages below
          </span>
          <div className="flex-1 h-px bg-green-300" />
        </div>
      )}

      <div className="flex items-start gap-3">
        <div
          className={`w-8 h-8 rounded-lg flex items-center justify-center text-[10px] font-semibold shrink-0 mt-0.5 ${getAvatarColor(effectiveSender)}`}
        >
          {getInitials(effectiveSender)}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <SelectMenu
              value={effectiveSender}
              onChange={(value) => dispatch({ type: 'SET_SENDER_OVERRIDE', index: idx, value })}
              options={participants.map((p) => ({ value: p, label: p }))}
              ariaLabel="Sender"
              className="!min-w-0 !border-transparent !bg-transparent !p-0 !text-sm font-semibold"
            />
            {msg.sentAt && (
              <span className="text-xs text-muted">{formatTimestamp(msg.sentAt)}</span>
            )}

            {msg.systemCardType && (
              <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-warm text-muted">
                {msg.systemCardType === 'CUSTOM_OFFER'
                  ? 'Custom Offer'
                  : msg.systemCardType === 'VIDEO_CALL'
                    ? 'Video Call'
                    : 'Order Request'}
              </span>
            )}
          </div>

          {msg.replyQuote && (
            <div className="border-l-2 border-border pl-3 mb-2 py-1">
              <p className="text-xs text-muted font-medium">{msg.replyQuote.quotedSender}</p>
              <p className="text-xs text-ink/60 line-clamp-2">{msg.replyQuote.quotedText}</p>
            </div>
          )}

          {isDuplicate ? (
            <SystemCardRow msg={msg} />
          ) : msg.systemCardType ? (
            <SystemCardRow msg={msg} />
          ) : (
            <>
              <AgentReview
                showPreview={false}
                content={msg.content}
                value={msg.agentReview}
                onChange={(review) => dispatch({ type: 'SET_AGENT_REVIEW', index: idx, review })}
              />
            </>
          )}

          {msg.attachmentRefs && msg.attachmentRefs.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {msg.attachmentRefs.map((ref, i) => {
                const m = ref.match(/^(.+?)\s+\((.+)\)$/)
                const name = m ? m[1] : ref
                const size = m ? m[2] : ''
                const fileKey = `${idx}-${i}`
                const uploaded = attachmentFiles[fileKey]
                return (
                  <label
                    key={i}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs cursor-pointer transition-colors ${
                      uploaded
                        ? 'bg-green-50 border border-green-200 text-green-700'
                        : 'bg-amber-50 border border-amber-200 text-amber-700 hover:bg-amber-100'
                    }`}
                  >
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) dispatch({ type: 'SET_ATTACHMENT_FILE', key: fileKey, file })
                        e.target.value = ''
                      }}
                    />
                    {uploaded ? (
                      <svg
                        className="w-3 h-3 shrink-0"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        viewBox="0 0 24 24"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    ) : (
                      <svg
                        className="w-3 h-3 shrink-0"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        viewBox="0 0 24 24"
                      >
                        <path
                          d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                    <span className="truncate max-w-[180px]">
                      {uploaded ? uploaded.name : name}
                    </span>
                    {!uploaded && size && <span className="text-[10px] opacity-70">{size}</span>}
                  </label>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
