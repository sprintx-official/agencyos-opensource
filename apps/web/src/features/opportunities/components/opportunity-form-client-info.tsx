import { useState } from 'react'
import { SelectMenu } from '@/shared/components/select-menu'

const labelCls = 'block text-xs font-medium text-muted mb-1'
const inputSmCls =
  'w-full bg-white border border-border rounded-lg px-2 py-1.5 text-xs text-ink placeholder:text-muted/50 focus:outline-none focus:ring-1 focus:ring-accent/30 focus:border-accent/50'
const dividerCls = 'border-t border-border/50 pt-4'

export interface ClientInfoState {
  clientCountry: string
  clientRating: string
  clientReviewsCount: string
  clientJobsPosted: string
  clientHireRate: string
  clientTotalSpent: string
  clientPastHires: string
  clientPaymentVerified: boolean
  clientMemberSince: string
  clientType: string
  clientIndustry: string
}

export const EMPTY_CLIENT: ClientInfoState = {
  clientCountry: '',
  clientRating: '',
  clientReviewsCount: '',
  clientJobsPosted: '',
  clientHireRate: '',
  clientTotalSpent: '',
  clientPastHires: '',
  clientPaymentVerified: false,
  clientMemberSince: '',
  clientType: '',
  clientIndustry: '',
}

interface ClientInfoSectionProps {
  state: ClientInfoState
  onChange: (patch: Partial<ClientInfoState>) => void
}

export function ClientInfoSection({ state: s, onChange }: ClientInfoSectionProps) {
  const [open, setOpen] = useState(false)

  return (
    <div className={dividerCls}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink transition-colors"
      >
        <span className="text-[10px]">{open ? '\u25BE' : '\u25B8'}</span>
        Client Info (optional)
      </button>
      {open && (
        <div className="mt-3 grid grid-cols-4 gap-2">
          <div>
            <label className={labelCls}>Country</label>
            <input
              className={inputSmCls}
              placeholder="US"
              value={s.clientCountry}
              onChange={(e) => onChange({ clientCountry: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>Rating</label>
            <input
              className={inputSmCls}
              type="number"
              min="0"
              max="5"
              step="0.1"
              placeholder="4.9"
              value={s.clientRating}
              onChange={(e) => onChange({ clientRating: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>Reviews</label>
            <input
              className={inputSmCls}
              type="number"
              placeholder="12"
              value={s.clientReviewsCount}
              onChange={(e) => onChange({ clientReviewsCount: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>Jobs Posted</label>
            <input
              className={inputSmCls}
              type="number"
              placeholder="25"
              value={s.clientJobsPosted}
              onChange={(e) => onChange({ clientJobsPosted: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>Hire Rate</label>
            <input
              className={inputSmCls}
              placeholder="100%"
              value={s.clientHireRate}
              onChange={(e) => onChange({ clientHireRate: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>Total Spent</label>
            <input
              className={inputSmCls}
              placeholder="$5,000"
              value={s.clientTotalSpent}
              onChange={(e) => onChange({ clientTotalSpent: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>Past Hires</label>
            <input
              className={inputSmCls}
              type="number"
              placeholder="8"
              value={s.clientPastHires}
              onChange={(e) => onChange({ clientPastHires: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>Member Since</label>
            <input
              className={inputSmCls}
              placeholder="Nov 2025"
              value={s.clientMemberSince}
              onChange={(e) => onChange({ clientMemberSince: e.target.value })}
            />
          </div>
          <div className="col-span-2">
            <label className={labelCls}>Industry</label>
            <input
              className={inputSmCls}
              placeholder="e.g. SaaS"
              value={s.clientIndustry}
              onChange={(e) => onChange({ clientIndustry: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>Type</label>
            <SelectMenu
              ariaLabel="Client type"
              className="w-full"
              value={s.clientType}
              onChange={(value) => onChange({ clientType: value })}
              options={[
                { value: '', label: '--' },
                { value: 'Individual', label: 'Individual' },
                { value: 'Company', label: 'Company' },
              ]}
            />
          </div>
          <div className="flex items-end pb-1">
            <label className="flex items-center gap-1.5 text-xs text-muted cursor-pointer">
              <input
                type="checkbox"
                checked={s.clientPaymentVerified}
                onChange={(e) => onChange({ clientPaymentVerified: e.target.checked })}
                className="rounded border-border"
              />
              Payment Verified
            </label>
          </div>
        </div>
      )}
    </div>
  )
}
