import type { UseFormReturn } from 'react-hook-form'
import type { AccountTagInfo, User } from '@agencyos/types'
import { SelectMenu } from '@/shared/components/select-menu'
import type { CreateAccountForm } from './account-form-defaults'

const platformOptions = [
  { value: 'WHATSAPP', label: 'WhatsApp' },
  { value: 'SLACK', label: 'Slack' },
  { value: 'EMAIL', label: 'Email' },
  { value: 'UPWORK', label: 'Upwork' },
  { value: 'FIVERR', label: 'Fiverr' },
  { value: 'TEAMS', label: 'Teams' },
  { value: 'TELEGRAM', label: 'Telegram' },
] as const

const tagColorMap: Record<string, { bg: string; dot: string; text: string }> = {
  amber: { bg: 'bg-amber-50', dot: 'bg-amber-400', text: 'text-amber-700' },
  green: { bg: 'bg-green-50', dot: 'bg-green-400', text: 'text-green-700' },
  purple: { bg: 'bg-purple-50', dot: 'bg-purple-400', text: 'text-purple-700' },
  blue: { bg: 'bg-blue-50', dot: 'bg-blue-400', text: 'text-blue-700' },
  red: { bg: 'bg-red-50', dot: 'bg-red-400', text: 'text-red-700' },
  teal: { bg: 'bg-teal-50', dot: 'bg-teal-400', text: 'text-teal-700' },
  orange: { bg: 'bg-orange-50', dot: 'bg-orange-400', text: 'text-orange-700' },
  rose: { bg: 'bg-rose-50', dot: 'bg-rose-400', text: 'text-rose-700' },
  indigo: { bg: 'bg-indigo-50', dot: 'bg-indigo-400', text: 'text-indigo-700' },
}

function getTagStyle(color: string) {
  return tagColorMap[color] || tagColorMap.blue
}

const STATUS_OPTIONS = [
  { value: 'PROSPECT', label: 'Prospect' },
  { value: 'INQUIRY', label: 'Inquiry' },
  { value: 'CONTACTED', label: 'Contacted' },
  { value: 'ENGAGED', label: 'Engaged' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'CHURNED', label: 'Churned' },
  { value: 'LOST', label: 'Lost' },
] as const

const LOST_REASON_OPTIONS = [
  { value: '', label: '— Pick one —' },
  { value: 'NO_REPLY', label: 'No Reply' },
  { value: 'LOW_BUDGET', label: 'Low Budget' },
  { value: 'OUT_OF_SCOPE', label: 'Out of Scope' },
  { value: 'WENT_ELSEWHERE', label: 'Went Elsewhere' },
  { value: 'SCAM', label: 'Scam' },
  { value: 'OTHER', label: 'Other' },
] as const

const inputClass =
  'w-full px-3.5 py-2.5 border border-border rounded-lg text-sm text-ink placeholder-muted bg-surface outline-none focus:ring-2 focus:ring-ink/20 focus:border-ink/40 transition-all'
const labelClass = 'block text-[11px] font-medium text-muted mb-1.5 uppercase tracking-wider'

type PlatformValue = NonNullable<CreateAccountForm['platforms']>[number]

interface AccountClassificationSectionProps {
  form: UseFormReturn<CreateAccountForm>
  selectedPlatforms: PlatformValue[]
  selectedTagIds: string[]
  tags: AccountTagInfo[]
  bdUsers: User[]
  isEdit: boolean
}

export function AccountClassificationSection({
  form,
  selectedPlatforms,
  selectedTagIds,
  tags,
  bdUsers,
  isEdit,
}: AccountClassificationSectionProps) {
  const { register, setValue, watch } = form
  const status = watch('status') ?? 'PROSPECT'
  const lostReason = watch('lostReason') ?? ''
  const primaryOwnerId = watch('primaryOwnerId') ?? ''
  const bdOptions = [
    { value: '', label: 'None — only you will see this client' },
    ...bdUsers.map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName}` })),
  ]

  function togglePlatform(value: PlatformValue) {
    const next = selectedPlatforms.includes(value)
      ? selectedPlatforms.filter((p) => p !== value)
      : [...selectedPlatforms, value]
    setValue('platforms', next, { shouldValidate: true })
  }

  function toggleTag(tagId: string) {
    const next = selectedTagIds.includes(tagId)
      ? selectedTagIds.filter((id) => id !== tagId)
      : [...selectedTagIds, tagId]
    setValue('tagIds', next, { shouldValidate: true })
  }

  return (
    <div>
      <p className="text-[10px] font-semibold text-muted/60 uppercase tracking-widest mb-3">
        Classification
      </p>

      <div className="mb-4">
        <label className={labelClass}>Status</label>
        <SelectMenu
          value={status}
          options={STATUS_OPTIONS}
          onChange={(v) => setValue('status', v, { shouldDirty: true })}
          ariaLabel="Status"
        />
      </div>

      {status === 'LOST' && (
        <div className="mb-4 rounded-lg border border-tag-red-text/20 bg-tag-red/40 p-3 space-y-3">
          <div>
            <label className={labelClass}>Lost Reason</label>
            <SelectMenu
              value={lostReason}
              options={LOST_REASON_OPTIONS}
              onChange={(v) => setValue('lostReason', v === '' ? null : v, { shouldDirty: true })}
              ariaLabel="Lost reason"
            />
          </div>
          <div>
            <label className={labelClass}>
              Lost Note{' '}
              <span className="normal-case tracking-normal font-normal text-muted/50">
                (optional)
              </span>
            </label>
            <textarea
              placeholder="Anything specific worth remembering — e.g., budget cap, competitor name…"
              rows={2}
              {...register('lostNote')}
              className={inputClass + ' resize-none'}
            />
          </div>
        </div>
      )}

      {!isEdit && bdUsers.length > 0 && (
        <div className="mb-4">
          <label className={labelClass}>
            Assign to BD{' '}
            <span className="normal-case tracking-normal font-normal text-muted/50">
              (optional)
            </span>
          </label>
          <SelectMenu
            value={primaryOwnerId}
            options={bdOptions}
            onChange={(v) => setValue('primaryOwnerId', v, { shouldDirty: true })}
            ariaLabel="Assign to BD"
          />
        </div>
      )}

      <div className="mb-4">
        <label className={labelClass}>Platforms</label>
        <div className="flex flex-wrap gap-2 mt-1">
          {platformOptions.map((p) => {
            const isSelected = selectedPlatforms.includes(p.value)
            return (
              <button
                key={p.value}
                type="button"
                onClick={() => togglePlatform(p.value)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                  isSelected ? 'bg-ink text-surface' : 'bg-warm text-muted hover:bg-ink/10'
                }`}
              >
                {p.label}
              </button>
            )
          })}
        </div>
      </div>

      {tags.length > 0 && (
        <div>
          <label className={labelClass}>Tags</label>
          <div className="flex flex-wrap gap-2 mt-1">
            {tags.map((tag) => {
              const style = getTagStyle(tag.color)
              const isSelected = selectedTagIds.includes(tag.id)
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => toggleTag(tag.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                    isSelected
                      ? 'bg-ink text-surface'
                      : `${style.bg} ${style.text} hover:opacity-80`
                  }`}
                >
                  {!isSelected && (
                    <span className={`w-1.5 h-1.5 rounded-full ${style.dot} inline-block`} />
                  )}
                  {tag.name}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
