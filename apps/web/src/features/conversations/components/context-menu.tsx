import { useState, useEffect, useRef } from 'react'
import type { MessageInfo } from '../types'
import { AgentApprovalAction } from '@/features/import-chat/components/agent-approval-action'
import { SavedAgentReview } from '@/features/import-chat/components/saved-agent-review'

interface ContextMenuProps {
  x: number
  y: number
  msgType: 'message' | 'system'
  msg: MessageInfo
  teamMembers: { id: string; firstName: string; lastName: string }[]
  accountContacts: { id: string; name: string; email: string }[]
  onClose: () => void
  onCopyMessage: () => void
  onEditContent: () => void
  onEditTimestamp: () => void
  onChangeSender: (update: {
    senderType?: string
    externalSenderName?: string
    senderId?: string
    accountContactId?: string
  }) => void
  onAttachFile: () => void
  onInsert: (position: 'before' | 'after', type: string) => void
  onDelete: () => void
}

export function ContextMenu({
  x,
  y,
  msgType,
  msg,
  teamMembers,
  accountContacts,
  onClose,
  onCopyMessage,
  onEditContent,
  onEditTimestamp,
  onChangeSender,
  onAttachFile,
  onInsert,
  onDelete,
}: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ x, y })
  const [hoveredSub, setHoveredSub] = useState<string | null>(null)
  const [reviewing, setReviewing] = useState(false)

  useEffect(() => {
    if (!menuRef.current) return
    const rect = menuRef.current.getBoundingClientRect()
    let nx = x
    let ny = y
    if (x + rect.width > window.innerWidth - 8) nx = window.innerWidth - rect.width - 8
    if (y + rect.height > window.innerHeight - 8) ny = window.innerHeight - rect.height - 8
    if (nx < 4) nx = 4
    if (ny < 4) ny = 4
    if (nx !== x || ny !== y) setPos({ x: nx, y: ny })
  }, [x, y])

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) onClose()
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleKey)
    }
  }, [onClose])

  const insertTypes = [
    { key: 'CUSTOM_OFFER', label: 'Custom Offer' },
    { key: 'ORDER_REQUEST', label: 'Order Request' },
    { key: 'VIDEO_CALL', label: 'Meeting' },
    { key: 'TEXT', label: 'Text message' },
    { key: 'FILE', label: 'Image / file…' },
  ]

  const itemCls =
    'w-full text-left px-3 py-1.5 text-xs text-ink hover:bg-warm transition-colors flex items-center justify-between'

  if (reviewing) return <SavedAgentReview messageId={msg.id} onClose={onClose} />

  return (
    <div
      ref={menuRef}
      className="fixed z-50 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[180px] select-none"
      style={{ left: pos.x, top: pos.y }}
    >
      {msg.content && msg.content.trim().length > 0 && (
        <>
          <button
            className={itemCls}
            onClick={() => {
              onCopyMessage()
              onClose()
            }}
          >
            Copy message
          </button>
          <div className="my-1 border-t border-border" />
        </>
      )}
      <p className="px-3 py-1 text-[10px] font-medium text-muted uppercase tracking-wider">Edit</p>
      {msgType === 'message' && msg.content.trim() && (
        <AgentApprovalAction messageId={msg.id} content={msg.content} variant="menu" />
      )}
      <button className={itemCls} onClick={() => setReviewing(true)}>
        Review agent access
      </button>
      <button
        data-manage="conversations"
        className={itemCls}
        onClick={() => {
          onEditContent()
          onClose()
        }}
      >
        {msgType === 'system' ? 'Edit details' : 'Edit content'}
      </button>
      <button
        data-manage="conversations"
        className={itemCls}
        onClick={() => {
          onEditTimestamp()
          onClose()
        }}
      >
        Edit timestamp
      </button>

      <div
        className="relative"
        onMouseEnter={() => setHoveredSub('sender')}
        onMouseLeave={() => setHoveredSub(null)}
      >
        <button className={itemCls}>
          Change sender
          <svg
            className="w-3 h-3 text-muted"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
        {hoveredSub === 'sender' && (
          <div className="absolute left-full top-0 ml-0.5 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[180px] max-h-[300px] overflow-y-auto">
            {teamMembers.length > 0 && (
              <>
                <p className="px-3 py-1 text-[10px] font-medium text-muted uppercase tracking-wider">
                  Team
                </p>
                {teamMembers.map((tm) => {
                  const fullName = `${tm.firstName} ${tm.lastName}`.trim()
                  const isCurrent = msg.senderId === tm.id
                  return (
                    <button
                      key={tm.id}
                      className={`${itemCls} ${isCurrent ? 'bg-blue-50 text-blue-700 font-medium' : ''}`}
                      onClick={() => {
                        onChangeSender({
                          senderType: 'TEAM_MEMBER',
                          externalSenderName: fullName,
                          senderId: tm.id,
                        })
                        onClose()
                      }}
                    >
                      {fullName}
                      {isCurrent && <span className="text-blue-500">&#10003;</span>}
                    </button>
                  )
                })}
              </>
            )}
            {accountContacts.length > 0 && (
              <>
                <p className="px-3 py-1 text-[10px] font-medium text-muted uppercase tracking-wider mt-1">
                  Client
                </p>
                {accountContacts.map((cc) => {
                  const isCurrent = msg.accountContactId === cc.id
                  return (
                    <button
                      key={cc.id}
                      className={`${itemCls} ${isCurrent ? 'bg-amber-50 text-amber-700 font-medium' : ''}`}
                      onClick={() => {
                        onChangeSender({
                          senderType: 'CLIENT_CONTACT',
                          accountContactId: cc.id,
                          externalSenderName: cc.name,
                        })
                        onClose()
                      }}
                    >
                      {cc.name}
                      {isCurrent && <span className="text-amber-500">&#10003;</span>}
                    </button>
                  )
                })}
              </>
            )}
          </div>
        )}
      </div>

      {msgType === 'message' && (
        <button
          className={itemCls}
          onClick={() => {
            onAttachFile()
            onClose()
          }}
        >
          Attach file
        </button>
      )}

      <div className="my-1 border-t border-border" />

      <div
        className="relative"
        onMouseEnter={() => setHoveredSub('before')}
        onMouseLeave={() => setHoveredSub(null)}
      >
        <button className={itemCls}>
          Insert before
          <svg
            className="w-3 h-3 text-muted"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
        {hoveredSub === 'before' && (
          <div className="absolute left-full top-0 ml-0.5 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[160px]">
            {insertTypes.map((t) => (
              <button
                key={t.key}
                className={itemCls}
                onClick={() => {
                  onInsert('before', t.key)
                  onClose()
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div
        className="relative"
        onMouseEnter={() => setHoveredSub('after')}
        onMouseLeave={() => setHoveredSub(null)}
      >
        <button className={itemCls}>
          Insert after
          <svg
            className="w-3 h-3 text-muted"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
        {hoveredSub === 'after' && (
          <div className="absolute left-full top-0 ml-0.5 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[160px]">
            {insertTypes.map((t) => (
              <button
                key={t.key}
                className={itemCls}
                onClick={() => {
                  onInsert('after', t.key)
                  onClose()
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="my-1 border-t border-border" />
      <button
        data-manage="conversations"
        className="w-full text-left px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 transition-colors"
        onClick={() => {
          onDelete()
          onClose()
        }}
      >
        Delete
      </button>
    </div>
  )
}
