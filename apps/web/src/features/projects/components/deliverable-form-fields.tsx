import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useEffect, useRef } from 'react'
import type { ChangeEvent } from 'react'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { SelectMenu } from '@/shared/components/select-menu'
import type { SalesChannelOption } from '../api/deliverables'
import type { UseFormRegister, UseFormSetValue, UseFormWatch } from 'react-hook-form'
import type { CreateDeliverableForm } from './deliverable-form-helpers'

const RATING_OPTIONS = [
  { value: '', label: 'Not captured' },
  { value: '5', label: '5' },
  { value: '4', label: '4' },
  { value: '3', label: '3' },
  { value: '2', label: '2' },
  { value: '1', label: '1' },
  { value: 'NO_RATING', label: 'No rating provided' },
]

interface DeliverableFormFieldsProps {
  billingType: string
  register: UseFormRegister<CreateDeliverableForm>
  watch: UseFormWatch<CreateDeliverableForm>
  setValue: UseFormSetValue<CreateDeliverableForm>
  salesChannels: SalesChannelOption[]
  initialBudget?: string | number | null
}

interface DeliverableDateFieldErrors {
  internalDeadline?: { message?: unknown }
}

function toNumber(v: unknown): number {
  return Number(String(v ?? '').replace(/,/g, ''))
}

export function DeliverableFinancialFields({
  billingType,
  register,
  watch,
  setValue,
  salesChannels,
  initialBudget,
}: DeliverableFormFieldsProps) {
  const hourlyRate = watch('hourlyRate')
  const budgetHours = watch('budgetHours')
  const clientRating = watch('clientRating')
  const clientRatingUnavailable = watch('clientRatingUnavailable')
  const userTouchedBudget = useRef(Boolean(String(initialBudget ?? '').trim()))
  const budgetHoursReg = register('budgetHours', { valueAsNumber: true })
  const budgetReg = register('budget')
  const ratingValue = clientRatingUnavailable
    ? 'NO_RATING'
    : clientRating === undefined || clientRating === null || clientRating === ''
      ? ''
      : String(clientRating)

  useEffect(() => {
    if (userTouchedBudget.current) return
    if (billingType !== 'HOURLY') return
    const rate = toNumber(hourlyRate)
    const hours = toNumber(budgetHours)
    if (!isFinite(rate) || rate <= 0 || !isFinite(hours) || hours <= 0) return
    const calc = Math.round(rate * hours * 100) / 100
    setValue('budget', calc, { shouldValidate: false, shouldDirty: true })
  }, [hourlyRate, budgetHours, billingType, setValue])

  const onBudgetChange = (e: ChangeEvent<HTMLInputElement>) => {
    userTouchedBudget.current = true
    void budgetReg.onChange(e)
  }

  return (
    <div>
      <p className="text-[10px] font-semibold text-muted/60 uppercase tracking-widest mb-3">
        Financial
      </p>
      {billingType === 'FIXED' && (
        <div>
          <label className={labelClass}>Budget (USD)</label>
          <input
            type="text"
            placeholder="e.g. 5000"
            {...budgetReg}
            onChange={onBudgetChange}
            className={inputClass}
          />
        </div>
      )}
      {billingType === 'HOURLY' && (
        <div>
          <label className={labelClass}>Hourly Rate (USD)</label>
          <input
            type="text"
            placeholder="e.g. 75"
            {...register('hourlyRate', { valueAsNumber: true })}
            className={inputClass}
          />
        </div>
      )}
      <div className="mt-3">
        <label className={labelClass}>
          Budget Hours{' '}
          <span className="normal-case tracking-normal font-normal text-muted/50">
            (allocated to builder)
          </span>
        </label>
        <input
          type="number"
          step="any"
          min="0"
          placeholder="e.g. 40"
          {...budgetHoursReg}
          className={inputClass}
        />
      </div>
      {billingType === 'HOURLY' && (
        <div className="mt-3">
          <label className={labelClass}>
            Budget (USD){' '}
            <span className="normal-case tracking-normal font-normal text-muted/50">
              (total value)
            </span>
          </label>
          <input
            type="text"
            placeholder="auto: rate × hours"
            {...budgetReg}
            onChange={onBudgetChange}
            className={inputClass}
          />
          {!userTouchedBudget.current && (
            <p className="text-[11px] text-muted/70 mt-1">
              Auto-calculated as hourly rate × budget hours. Edit to override.
            </p>
          )}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
        <div>
          <label className={labelClass}>Sales Channel</label>
          <SelectMenu
            ariaLabel="Sales channel"
            placeholder="Select channel..."
            value={String(watch('salesChannelId') ?? '')}
            onChange={(v) => setValue('salesChannelId', v, { shouldDirty: true })}
            options={[
              { value: '', label: 'Select channel...' },
              ...salesChannels.map((ch) => ({
                value: ch.id,
                label: `${ch.name} (${ch.platform})`,
              })),
            ]}
          />
        </div>
        <div>
          <label className={labelClass}>
            Platform Order ID{' '}
            <span className="normal-case tracking-normal font-normal text-muted/50">
              (optional)
            </span>
          </label>
          <input
            type="text"
            placeholder="e.g. FO-123456"
            {...register('platformOrderId')}
            className={inputClass}
          />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
        <div>
          <label className={labelClass}>
            Tip (USD){' '}
            <span className="normal-case tracking-normal font-normal text-muted/50">
              (optional)
            </span>
          </label>
          <input
            type="number"
            step="any"
            min="0"
            placeholder="0"
            {...register('tip', { valueAsNumber: true })}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>
            Booking Month{' '}
            <span className="normal-case tracking-normal font-normal text-muted/50">
              (optional)
            </span>
          </label>
          <input type="month" {...register('bookingMonth')} className={inputClass} />
        </div>
      </div>
      <div className="mt-3">
        <label className={labelClass}>Client Rating</label>
        <SelectMenu
          ariaLabel="Client rating"
          value={ratingValue}
          options={RATING_OPTIONS}
          onChange={(value) => {
            setValue('clientRatingUnavailable', value === 'NO_RATING', {
              shouldDirty: true,
              shouldValidate: true,
            })
            setValue('clientRating', value && value !== 'NO_RATING' ? Number(value) : null, {
              shouldDirty: true,
              shouldValidate: true,
            })
          }}
        />
      </div>
    </div>
  )
}

export function DeliverableDateFields({
  register,
  errors,
}: {
  register: UseFormRegister<CreateDeliverableForm>
  errors?: DeliverableDateFieldErrors
}) {
  return (
    <div>
      <p className="text-[10px] font-semibold text-muted/60 uppercase tracking-widest mb-3">
        Dates
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Real Deadline</label>
          <DateInput type="date" {...register('realDeadline')} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Internal Deadline *</label>
          <DateInput type="date" {...register('internalDeadline')} className={inputClass} />
          {errors?.internalDeadline && (
            <p className="text-xs text-tag-red-text mt-1">
              {errors.internalDeadline.message as string}
            </p>
          )}
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
        <div>
          <label className={labelClass}>
            Order Accepted On{' '}
            <span className="normal-case tracking-normal font-normal text-muted/50">
              (optional)
            </span>
          </label>
          <DateInput type="date" {...register('orderAcceptedOn')} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>
            Start Date{' '}
            <span className="normal-case tracking-normal font-normal text-muted/50">
              (optional)
            </span>
          </label>
          <DateInput type="date" {...register('startDate')} className={inputClass} />
        </div>
      </div>
      <div className="mt-3">
        <label className={labelClass}>
          End Date{' '}
          <span className="normal-case tracking-normal font-normal text-muted/50">(optional)</span>
        </label>
        <DateInput type="date" {...register('endDate')} className={inputClass} />
      </div>
    </div>
  )
}
