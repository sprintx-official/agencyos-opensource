import { useState } from 'react'
import { toast } from 'sonner'
import type { Policy, PolicyKey } from '@agencyos/validation'
import type { PolicyDTO } from '@agencyos/types'
import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { extractErrorMessage } from '@/shared/lib/api'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { usePolicyQuery } from '@/shared/hooks/use-policy'
import { useUpdatePolicy } from '../../hooks/use-policy-admin'
import { comparable, formatRuleValue, reviewDraft, RULE_GROUPS, type Draft } from './rule-fields'
import { RuleInput } from './rule-input'
import { RulesHistory } from './rules-history'

function RulesForm({ policy }: { policy: PolicyDTO<Policy> }) {
  const { values, defaults, today } = policy
  const update = useUpdatePolicy()
  const [draft, setDraft] = useState<Draft>({})
  const [effectiveFrom, setEffectiveFrom] = useState('')
  const { changes, errors } = reviewDraft(draft, values)
  const changed = Object.keys(changes).length
  const invalid = Object.keys(errors).length > 0
  const startDate = effectiveFrom || today
  const dateError = startDate < today ? 'Choose today or a later date' : undefined

  const set = (key: PolicyKey, value: Draft[PolicyKey]) =>
    setDraft((previous) => ({ ...previous, [key]: value }))

  function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!changed || invalid || dateError) return
    update.mutate(
      { changes, effectiveFrom: startDate },
      {
        onSuccess: () => {
          toast.success(startDate === today ? 'Company rules saved' : 'Change scheduled')
          setDraft({})
          setEffectiveFrom('')
        },
        onError: (err) => toast.error(extractErrorMessage(err, 'Could not save the rules')),
      },
    )
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      {RULE_GROUPS.map((group) => (
        <div key={group.title} className="bg-white border border-border rounded-xl">
          <div className="px-6 py-4 border-b border-border">
            <h2 className="text-sm font-semibold text-ink uppercase tracking-wider">
              {group.title}
            </h2>
          </div>
          <div className="grid gap-x-8 gap-y-3 p-6 md:grid-cols-2">
            {group.fields.map((field) => {
              const value = draft[field.key] ?? values[field.key]
              const error = errors[field.key]
              const isDefault = comparable(value) === comparable(defaults[field.key])
              return (
                <div key={field.key}>
                  <label htmlFor={`rule-${field.key}`} className={labelClass}>
                    {field.label}
                  </label>
                  <RuleInput
                    field={field}
                    value={value}
                    invalid={!!error}
                    onChange={(next) => set(field.key, next)}
                  />
                  <p className="mt-1 text-[11px] text-muted">
                    {field.hint}{' '}
                    {!isDefault && (
                      <button
                        type="button"
                        aria-label={`Reset ${field.label} to default`}
                        onClick={() => set(field.key, defaults[field.key])}
                        className="cursor-pointer font-medium text-ink hover:underline"
                      >
                        Reset to {formatRuleValue(field.key, defaults[field.key])}
                      </button>
                    )}
                  </p>
                  {/* Reserved height: an error must not move the fields below it. */}
                  <p
                    id={`rule-${field.key}-error`}
                    role="alert"
                    className="min-h-4 text-xs text-tag-red-text"
                  >
                    {error}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      ))}

      <div className="bg-white border border-border rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="w-56">
            <label htmlFor="rules-effective-from" className={labelClass}>
              Applies from
            </label>
            <DateInput
              id="rules-effective-from"
              type="date"
              min={today}
              value={startDate}
              onChange={(event) => setEffectiveFrom(event.target.value)}
              className={inputClass}
            />
            <p role="alert" className="min-h-4 text-xs text-tag-red-text">
              {dateError}
            </p>
          </div>
          <div className="flex items-center gap-3 pt-5">
            <button
              type="button"
              onClick={() => setDraft({ ...defaults })}
              className="cursor-pointer text-sm text-muted hover:text-ink"
            >
              Reset all to defaults
            </button>
            <button
              type="button"
              disabled={Object.keys(draft).length === 0}
              onClick={() => setDraft({})}
              className="cursor-pointer text-sm text-muted hover:text-ink disabled:opacity-40"
            >
              Discard
            </button>
            <button
              type="submit"
              disabled={!changed || invalid || !!dateError || update.isPending}
              className="cursor-pointer rounded-lg bg-accent px-5 py-2 text-sm font-medium text-surface hover:bg-accent/90 disabled:cursor-default disabled:opacity-40"
            >
              {update.isPending ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </div>
        <p className="text-xs text-muted">
          Attendance and leave dated before this keep the rules they were recorded under.
        </p>
      </div>
    </form>
  )
}

export function CompanyRulesSection() {
  const { data, isError } = usePolicyQuery()
  if (!data) {
    return (
      <p className="text-sm text-muted">
        {isError ? 'Could not load the company rules.' : 'Loading…'}
      </p>
    )
  }
  return (
    <>
      <RulesForm policy={data} />
      <RulesHistory />
    </>
  )
}
