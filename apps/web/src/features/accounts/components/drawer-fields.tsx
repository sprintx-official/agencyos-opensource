import { useState } from 'react'
import type { Account, AccountTagInfo } from '@agencyos/types'
import { accountSourceBadge } from '@/shared/lib/constants'
import { Money } from '@/shared/components/money'
import { SelectMenu } from '@/shared/components/select-menu'

const DIRECTIONS = ['INBOUND', 'OUTBOUND'] as const
const SOURCES = ['UPWORK', 'FIVERR', 'LINKEDIN', 'REFERRAL', 'DIRECT', 'WEBSITE', 'OTHER'] as const

const cap = (v: string) => v.charAt(0) + v.slice(1).toLowerCase()
const DIRECTION_OPTIONS = [
  { value: '', label: '—' },
  ...DIRECTIONS.map((d) => ({ value: d as string, label: cap(d) })),
]
const SOURCE_OPTIONS = [
  { value: '', label: '—' },
  ...SOURCES.map((d) => ({ value: d as string, label: cap(d) })),
]
const FIELD_CLASS = '!min-w-0 !text-[12px] !px-1.5 !py-0.5'

interface BdUser {
  id: string
  firstName: string
  lastName: string
}

interface DrawerFieldsProps {
  account: Account
  bdUsers: BdUser[]
  onField: (data: Record<string, any>) => void
  onAssign: (userId: string) => void
}

export function DrawerFields({ account, bdUsers, onField, onAssign }: DrawerFieldsProps) {
  const [editingValue, setEditingValue] = useState(false)
  const [estValueInput, setEstValueInput] = useState('')
  const srcBadge = account.source ? accountSourceBadge[account.source] : null
  const currentOwner = account.primaryOwner ?? null

  function saveEstValue() {
    const num = parseFloat(estValueInput)
    if (!isNaN(num)) onField({ estimatedValue: num })
    setEditingValue(false)
  }

  return (
    <div className="px-5 py-4 space-y-2 text-sm">
      <KeyFact label="Direction">
        <SelectMenu
          ariaLabel="Direction"
          className={FIELD_CLASS}
          value={account.direction ?? ''}
          options={DIRECTION_OPTIONS}
          onChange={(v) => onField({ direction: v || null })}
        />
      </KeyFact>
      <KeyFact label="Source">
        <SelectMenu
          ariaLabel="Source"
          className={FIELD_CLASS}
          value={account.source ?? ''}
          options={SOURCE_OPTIONS}
          onChange={(v) => onField({ source: v || null })}
        />
      </KeyFact>
      <KeyFact label="Owner">
        <SelectMenu
          ariaLabel="Owner"
          className={FIELD_CLASS}
          value={currentOwner?.id ?? ''}
          options={[
            { value: '', label: '—' },
            ...bdUsers.map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName}` })),
          ]}
          onChange={(v) => {
            if (v) onAssign(v)
          }}
        />
      </KeyFact>
      <KeyFact label="Reach">
        {account.links && account.links.length > 0 ? (
          <div className="text-right space-y-0.5">
            {account.links.map((l, i) => (
              <a
                key={i}
                href={l.url.startsWith('http') ? l.url : `https://${l.url}`}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-[12px] text-blue-700 hover:underline truncate max-w-[200px]"
              >
                {l.url}
              </a>
            ))}
          </div>
        ) : (
          <span className="text-muted">—</span>
        )}
      </KeyFact>
      <KeyFact label="Est. value">
        {editingValue ? (
          <input
            autoFocus
            type="number"
            className="text-[12px] border-b border-ink/30 outline-none w-24 text-right"
            value={estValueInput}
            onChange={(e) => setEstValueInput(e.target.value)}
            onBlur={saveEstValue}
            onKeyDown={(e) => {
              if (e.key === 'Enter') saveEstValue()
              if (e.key === 'Escape') setEditingValue(false)
            }}
          />
        ) : (
          <button
            data-manage-value="accounts"
            className="group flex items-center gap-1 text-right"
            onClick={() => {
              setEstValueInput(account.estimatedValue?.toString() ?? '')
              setEditingValue(true)
            }}
          >
            {account.estimatedValue != null ? (
              <Money amount={account.estimatedValue} />
            ) : (
              <span className="text-muted">—</span>
            )}
            <svg
              className="w-3 h-3 text-muted opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
        )}
      </KeyFact>
      {account.tags && account.tags.length > 0 && (
        <KeyFact label="Tags">
          <div className="flex flex-wrap gap-1 justify-end">
            {account.tags.map((t: AccountTagInfo) => (
              <span
                key={t.id}
                className="text-[10px] px-2 py-0.5 rounded-full font-medium"
                style={{ background: `${t.color}20`, color: t.color }}
              >
                {t.name}
              </span>
            ))}
          </div>
        </KeyFact>
      )}
      {srcBadge && (
        <div className="pt-1">
          <span
            className={`text-[10px] px-2 py-0.5 rounded font-medium ${srcBadge.bg} ${srcBadge.text}`}
          >
            {srcBadge.label}
          </span>
        </div>
      )}
    </div>
  )
}

function KeyFact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <p className="text-[10px] text-muted uppercase tracking-wider font-medium shrink-0">
        {label}
      </p>
      <div className="text-right">{children}</div>
    </div>
  )
}
