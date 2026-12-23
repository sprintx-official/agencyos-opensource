import type { UseFormReturn } from 'react-hook-form'
import type { AccountLink } from '@agencyos/types'
import { SelectMenu } from '@/shared/components/select-menu'
import { labelClass } from '@/shared/lib/constants'
import { ReachLinksRepeater } from './reach-links'
import type { CreateAccountForm } from './account-form-defaults'

const INBOUND_SOURCES = new Set(['UPWORK', 'FIVERR', 'WEBSITE'])

const SOURCE_OPTIONS = [
  { value: '', label: '—' },
  { value: 'UPWORK', label: 'Upwork' },
  { value: 'FIVERR', label: 'Fiverr' },
  { value: 'LINKEDIN', label: 'LinkedIn' },
  { value: 'REFERRAL', label: 'Referral' },
  { value: 'DIRECT', label: 'Direct / Cold' },
  { value: 'WEBSITE', label: 'Website' },
]

const DIRECTION_OPTIONS = [
  { value: '', label: 'Auto from source' },
  { value: 'INBOUND', label: '↙ Inbound' },
  { value: 'OUTBOUND', label: '↗ Outbound' },
]

export function AccountSourceSection({ form }: { form: UseFormReturn<CreateAccountForm> }) {
  const { watch, setValue } = form
  const source = watch('source') || ''
  const direction = watch('direction')
  const links = (watch('links') || []) as AccountLink[]
  const derivedInbound =
    direction === 'INBOUND' || (!direction && INBOUND_SOURCES.has(source.toUpperCase()))

  return (
    <div>
      <p className="text-[10px] font-semibold text-muted/60 uppercase tracking-widest mb-3">
        Source & Reach
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Source</label>
          <SelectMenu
            value={source}
            options={SOURCE_OPTIONS}
            onChange={(v) => setValue('source', v, { shouldDirty: true })}
            ariaLabel="Source"
          />
        </div>
        <div>
          <label className={labelClass}>Direction</label>
          <SelectMenu
            value={direction ?? ''}
            options={DIRECTION_OPTIONS}
            onChange={(v) =>
              setValue('direction', v === '' ? undefined : (v as 'INBOUND' | 'OUTBOUND'), {
                shouldDirty: true,
              })
            }
            ariaLabel="Direction"
          />
        </div>
      </div>

      {derivedInbound ? (
        <div className="mt-3 rounded-lg border border-border bg-warm px-3 py-2.5 flex items-start gap-2">
          <span className="text-muted text-[11px] mt-0.5">ℹ</span>
          <p className="text-[12px] text-muted leading-snug">
            Inbound — reachability is via the platform. No extra links needed.
          </p>
        </div>
      ) : (
        <div className="mt-3">
          <label className={labelClass}>Reach — how to contact them</label>
          <ReachLinksRepeater
            links={links}
            onChange={(next) => setValue('links', next, { shouldDirty: true })}
          />
        </div>
      )}
    </div>
  )
}
