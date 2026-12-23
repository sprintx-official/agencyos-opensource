import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useState } from 'react'
import { SelectMenu } from '@/shared/components/select-menu'
import type { MessageInfo } from '../types'

interface InlineCardFormProps {
  mode: 'insert' | 'edit'
  insertType?: string
  position?: 'before' | 'after'
  anchorMsg?: MessageInfo
  msg?: MessageInfo
  teamMembers: { id: string; firstName: string; lastName: string }[]
  accountContacts: { id: string; name: string; email: string }[]
  onSave: (payload: Record<string, unknown>) => Promise<void>
  onCancel: () => void
}

export function InlineCardForm({
  mode,
  insertType,
  position,
  anchorMsg,
  msg,
  teamMembers,
  accountContacts,
  onSave,
  onCancel,
}: InlineCardFormProps) {
  const cardType =
    mode === 'edit'
      ? (msg?.metadata as Record<string, string> | undefined)?.systemCardType ||
        msg?.messageType ||
        'TEXT'
      : insertType || 'TEXT'

  const isText = cardType === 'TEXT'
  const isVideoCall = cardType === 'VIDEO_CALL'
  const isOfferOrOrder = cardType === 'CUSTOM_OFFER' || cardType === 'ORDER_REQUEST'

  const existingMeta = (msg?.metadata || {}) as Record<string, string | undefined>

  const [content, setContent] = useState(msg?.content || '')
  const [price, setPrice] = useState(existingMeta.price || '')
  const [delivery, setDelivery] = useState(existingMeta.delivery || '')
  const [description, setDescription] = useState(existingMeta.description || '')
  const [duration, setDuration] = useState(existingMeta.duration || '')
  const [senderType, setSenderType] = useState<string>(msg?.senderType || 'TEAM_MEMBER')
  const [senderId, setSenderId] = useState<string>(msg?.senderId || teamMembers[0]?.id || '')
  const [accountContactId, setAccountContactId] = useState<string>(
    msg?.accountContactId || accountContacts[0]?.id || '',
  )
  const [saving, setSaving] = useState(false)

  const defaultTimestamp = () => {
    if (!anchorMsg) return new Date().toISOString()
    const d = new Date(anchorMsg.sentAt)
    const offset = position === 'before' ? -60000 : 60000
    return new Date(d.getTime() + offset).toISOString()
  }

  const toLocal = (iso: string) => {
    const d = new Date(iso)
    const off = d.getTimezoneOffset()
    return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16)
  }

  const [sentAt, setSentAt] = useState(toLocal(msg?.sentAt || defaultTimestamp()))

  const typeLabels: Record<string, string> = {
    CUSTOM_OFFER: 'Custom Offer',
    ORDER_REQUEST: 'Order Request',
    VIDEO_CALL: 'Meeting',
    TEXT: 'Text Message',
  }

  const title =
    mode === 'edit'
      ? `Edit ${typeLabels[cardType] || cardType}`
      : `Add ${typeLabels[cardType] || cardType}`

  async function handleSubmit() {
    setSaving(true)
    try {
      const payload: Record<string, unknown> = {}

      if (mode === 'insert') {
        payload.sentAt = new Date(sentAt).toISOString()
        payload.senderType = senderType
        if (senderType === 'TEAM_MEMBER' && senderId) {
          payload.senderId = senderId
          const tm = teamMembers.find((t) => t.id === senderId)
          if (tm) payload.externalSenderName = `${tm.firstName} ${tm.lastName}`.trim()
        }
        if (senderType === 'CLIENT_CONTACT' && accountContactId) {
          payload.accountContactId = accountContactId
          const cc = accountContacts.find((c) => c.id === accountContactId)
          if (cc) payload.externalSenderName = cc.name
        }
      }

      if (isText) {
        payload.messageType = 'TEXT'
        payload.content = content
      } else {
        payload.messageType = 'SYSTEM'
        payload.content = isOfferOrOrder
          ? description || `${typeLabels[cardType]}`
          : cardType === 'VIDEO_CALL'
            ? 'Video Call'
            : typeLabels[cardType]
        const meta: Record<string, string> = { systemCardType: cardType }
        if (isOfferOrOrder) {
          if (price) meta.price = price
          if (delivery) meta.delivery = delivery
          if (description) meta.description = description
        }
        if (isVideoCall && duration) meta.duration = duration
        payload.metadata = meta
      }

      await onSave(payload)
    } finally {
      setSaving(false)
    }
  }

  const inputCls =
    'w-full text-xs border border-border rounded-lg px-3 py-2 bg-white focus:outline-none focus:border-ink/40'

  return (
    <div className="flex justify-center py-3">
      <div className="bg-white border border-border rounded-xl shadow-sm w-full max-w-md">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <h3 className="text-sm font-medium text-ink">{title}</h3>
          <button onClick={onCancel} className="text-muted hover:text-ink transition-colors">
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="px-4 py-3 space-y-3">
          {isText && (
            <div>
              <label className="text-[11px] font-medium text-ink mb-1 block">Content</label>
              <textarea
                autoFocus
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={3}
                className={`${inputCls} resize-none`}
                placeholder="Message content..."
              />
            </div>
          )}

          {isOfferOrOrder && (
            <>
              <div>
                <label className="text-[11px] font-medium text-ink mb-1 block">Price</label>
                <input
                  type="text"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className={inputCls}
                  placeholder="e.g. $500"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-ink mb-1 block">Delivery</label>
                <input
                  type="text"
                  value={delivery}
                  onChange={(e) => setDelivery(e.target.value)}
                  className={inputCls}
                  placeholder="e.g. 7 days"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-ink mb-1 block">Description</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  className={`${inputCls} resize-none`}
                  placeholder="Description..."
                />
              </div>
            </>
          )}

          {isVideoCall && (
            <div>
              <label className="text-[11px] font-medium text-ink mb-1 block">Duration</label>
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className={inputCls}
                placeholder="e.g. 30 min"
              />
            </div>
          )}

          {mode === 'insert' && (
            <>
              <div>
                <label className="text-[11px] font-medium text-ink mb-1 block">Sender</label>
                <div className="flex rounded-md border border-border overflow-hidden mb-2">
                  <button
                    type="button"
                    onClick={() => setSenderType('TEAM_MEMBER')}
                    className={`flex-1 text-[11px] py-1.5 font-medium transition-colors ${senderType === 'TEAM_MEMBER' ? 'bg-blue-50 text-blue-600' : 'bg-white text-muted hover:bg-warm'}`}
                  >
                    Team
                  </button>
                  <button
                    type="button"
                    onClick={() => setSenderType('CLIENT_CONTACT')}
                    className={`flex-1 text-[11px] py-1.5 font-medium transition-colors ${senderType === 'CLIENT_CONTACT' ? 'bg-amber-50 text-amber-600' : 'bg-white text-muted hover:bg-warm'}`}
                  >
                    Client
                  </button>
                </div>
                {senderType === 'TEAM_MEMBER' && (
                  <SelectMenu
                    value={senderId}
                    onChange={setSenderId}
                    options={teamMembers.map((tm) => ({
                      value: tm.id,
                      label: `${tm.firstName} ${tm.lastName}`.trim(),
                    }))}
                    ariaLabel="Sender"
                    className="w-full"
                  />
                )}
                {senderType === 'CLIENT_CONTACT' && (
                  <SelectMenu
                    value={accountContactId}
                    onChange={setAccountContactId}
                    options={accountContacts.map((cc) => ({ value: cc.id, label: cc.name }))}
                    ariaLabel="Client contact"
                    className="w-full"
                  />
                )}
              </div>
              <div>
                <label className="text-[11px] font-medium text-ink mb-1 block">Timestamp</label>
                <DateInput
                  type="datetime-local"
                  value={sentAt}
                  onChange={(e) => setSentAt(e.target.value)}
                  className={inputCls}
                />
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-border">
          <button
            onClick={onCancel}
            className="text-xs text-muted hover:text-ink px-3 py-1.5 rounded-lg hover:bg-warm transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving}
            className="text-xs font-medium bg-ink text-surface px-4 py-1.5 rounded-lg hover:bg-accent transition-colors disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}
