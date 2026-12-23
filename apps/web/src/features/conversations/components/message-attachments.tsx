import { useState, useEffect } from 'react'
import { Link } from 'react-router'
import { api } from '@/shared/lib/api'
import { Mask } from '@/shared/components/money'
import { getSenderName, type MessageInfo } from '../types'
import { getMeetingDetailPath } from '@/features/meetings/components/meeting-video-navigation'

type AttachmentPreviewState =
  | { status: 'loading' }
  | { status: 'ready'; url: string }
  | { status: 'unavailable' }

export function AttachmentPreview({
  attachment,
  children,
}: {
  attachment: { id: string }
  children: (state: AttachmentPreviewState) => React.ReactNode
}) {
  const [state, setState] = useState<AttachmentPreviewState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    api
      .get(`/files/${attachment.id}/preview`)
      .then((r) => {
        if (cancelled) return
        const url = r.data?.data?.previewUrl
        setState(url ? { status: 'ready', url } : { status: 'unavailable' })
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'unavailable' })
      })
    return () => {
      cancelled = true
    }
  }, [attachment.id])

  return <>{children(state)}</>
}

export function GigCard({
  gig,
  salesChannelId,
}: {
  gig: { title?: string; url?: string; imageUrl?: string }
  salesChannelId?: string | null
}) {
  const content = (
    <div
      className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-warm border border-border max-w-[300px] ${salesChannelId ? 'hover:bg-surface transition-colors cursor-pointer' : ''}`}
    >
      {gig.imageUrl ? (
        <img
          src={gig.imageUrl}
          alt=""
          className="w-10 h-10 rounded object-cover shrink-0 border border-border"
        />
      ) : (
        <div className="w-10 h-10 rounded bg-surface border border-border flex items-center justify-center shrink-0">
          <svg
            className="w-4 h-4 text-muted"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            viewBox="0 0 24 24"
          >
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <path d="M3 9h18M9 21V9" />
          </svg>
        </div>
      )}
      <span className="text-xs text-ink font-medium line-clamp-2">{gig.title || 'Gig'}</span>
    </div>
  )
  return (
    <div className="mt-1.5 mb-0.5">
      <p className="text-[10px] text-muted mb-1">This message relates to:</p>
      {salesChannelId ? (
        <Link to={`/sales-channels/${salesChannelId}`} className="no-underline">
          {content}
        </Link>
      ) : (
        content
      )}
    </div>
  )
}

export function SystemCard({ msg }: { msg: MessageInfo }) {
  const metadata = (msg.metadata || {}) as Record<string, string | undefined>
  const cardType = metadata.systemCardType || 'VIDEO_CALL'
  const senderName = getSenderName(msg)

  if (cardType === 'CUSTOM_OFFER' || cardType === 'ORDER_REQUEST') {
    const isOffer = cardType === 'CUSTOM_OFFER'
    return (
      <div className="flex justify-center py-1">
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-warm border border-border max-w-sm w-full">
          <div className="w-8 h-8 rounded-full bg-surface flex items-center justify-center shrink-0 mt-0.5 border border-border">
            <svg
              className="w-4 h-4 text-muted"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              viewBox="0 0 24 24"
            >
              <path d="M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-ink">
              {isOffer ? 'Custom Offer' : 'Order Request'}
            </p>
            {metadata.price && (
              <p className="text-sm font-semibold text-ink mt-0.5">
                <Mask>{metadata.price}</Mask>
              </p>
            )}
            {metadata.description && (
              <p className="text-[11px] text-muted mt-0.5 line-clamp-2">{metadata.description}</p>
            )}
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              {metadata.delivery && (
                <span className="text-[10px] text-muted bg-surface px-1.5 py-0.5 rounded border border-border">
                  {metadata.delivery}
                </span>
              )}
              {metadata.weeklyLimit && (
                <span className="text-[10px] text-muted bg-surface px-1.5 py-0.5 rounded border border-border">
                  {metadata.weeklyLimit}
                </span>
              )}
              {metadata.timeEstimation && (
                <span className="text-[10px] text-muted bg-surface px-1.5 py-0.5 rounded border border-border">
                  {metadata.timeEstimation}
                </span>
              )}
            </div>
            <p className="text-[10px] text-muted mt-1.5">{senderName}</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex justify-center py-1">
      <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-warm border border-border max-w-sm">
        <div className="w-8 h-8 rounded-full bg-surface flex items-center justify-center shrink-0 border border-border">
          <svg
            className="w-4 h-4 text-muted"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            viewBox="0 0 24 24"
          >
            <path d="M15 10l5-3v10l-5-3V10Z" />
            <rect x="3" y="7" width="12" height="10" rx="1" />
          </svg>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-ink">Video Call</p>
          <p className="text-[11px] text-muted">
            {senderName}
            {metadata.duration ? ` · ${metadata.duration}` : ''}
          </p>
          {metadata.meetingId && (
            <div className="flex items-center gap-2 mt-1.5">
              <a
                href={getMeetingDetailPath(metadata.meetingId)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] text-ink hover:underline flex items-center gap-1"
              >
                <svg
                  width="10"
                  height="10"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                  <polyline points="15 3 21 3 21 9" />
                  <line x1="10" y1="14" x2="21" y2="3" />
                </svg>
                View
              </a>
              {metadata.hasTranscript && (
                <a
                  href={getMeetingDetailPath(metadata.meetingId)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] text-muted hover:text-ink hover:underline flex items-center gap-1"
                >
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="16" y1="13" x2="8" y2="13" />
                    <line x1="16" y1="17" x2="8" y2="17" />
                  </svg>
                  Transcript
                </a>
              )}
              {metadata.hasRecording && (
                <a
                  href={getMeetingDetailPath(metadata.meetingId)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] text-muted hover:text-ink hover:underline flex items-center gap-1"
                >
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polygon points="5 3 19 12 5 21 5 3" />
                  </svg>
                  Recording
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
