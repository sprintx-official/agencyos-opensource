import { useEffect, useRef, useState } from 'react'
import { DropdownPopover } from '@/features/accounts/components/account-table/cells/dropdown-popover'
import { useHideFinance, useMaskCurrency } from '@/shared/components/money'

interface Props {
  budget: string | null
  budgetType: string | null
  fitContent?: boolean
  onSave: (next: { budget: number | null; budgetType: string | null }) => Promise<void>
}

const BUDGET_TYPES: Array<{ value: string; label: string }> = [
  { value: 'FIXED', label: 'Fixed' },
  { value: 'HOURLY', label: 'Hourly' },
]

export function BudgetCell({ budget, budgetType, fitContent = false, onSave }: Props) {
  const hideFinance = useHideFinance()
  const maskCurrency = useMaskCurrency()
  const [open, setOpen] = useState(false)
  const [draftAmount, setDraftAmount] = useState(budget ?? '')
  const [draftType, setDraftType] = useState(budgetType ?? 'FIXED')
  const [saving, setSaving] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setDraftAmount(budget ?? '')
      setDraftType(budgetType ?? 'FIXED')
      setTimeout(() => inputRef.current?.select(), 0)
    }
  }, [open, budget, budgetType])

  async function commit() {
    const trimmed = draftAmount.trim()
    const parsed = trimmed === '' ? null : Number(trimmed)
    const nextBudget = parsed !== null && Number.isFinite(parsed) && parsed >= 0 ? parsed : null
    const nextType = nextBudget == null ? null : draftType
    const sameAmount = String(nextBudget ?? '') === (budget ?? '')
    const sameType = (nextType ?? '') === (budgetType ?? '')
    if (sameAmount && sameType) {
      setOpen(false)
      return
    }
    setSaving(true)
    try {
      await onSave({ budget: nextBudget, budgetType: nextType })
      setOpen(false)
    } catch {
      setDraftAmount(budget ?? '')
      setDraftType(budgetType ?? 'FIXED')
      setOpen(false)
    } finally {
      setSaving(false)
    }
  }

  const numeric = budget ? Number(budget) : 0
  const display =
    Number.isFinite(numeric) && numeric > 0
      ? `${maskCurrency(numeric)}${hideFinance || budgetType !== 'HOURLY' ? '' : '/hr'}`
      : ''

  return (
    <>
      <button
        data-manage-value="opportunities"
        ref={triggerRef}
        type="button"
        onClick={() => !hideFinance && setOpen((o) => !o)}
        disabled={hideFinance}
        className={`text-left text-sm hover:bg-warm/50 rounded px-1 -mx-1 py-0.5 transition-colors cursor-text disabled:cursor-not-allowed ${
          fitContent ? 'w-auto whitespace-nowrap' : 'w-full truncate'
        }`}
        title={hideFinance ? 'Finance is hidden' : 'Click to edit budget'}
      >
        {display ? (
          <span>{display}</span>
        ) : (
          <span className="text-[11px] text-muted">— Set budget</span>
        )}
      </button>
      <DropdownPopover
        triggerRef={triggerRef}
        open={open}
        onClose={() => setOpen(false)}
        minWidth={220}
      >
        <div className="p-2 space-y-2">
          <div className="flex items-center gap-1">
            <span className="text-sm text-muted">$</span>
            <input
              ref={inputRef}
              type="number"
              min={0}
              value={draftAmount}
              onChange={(e) => setDraftAmount(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commit()
                }
                if (e.key === 'Escape') setOpen(false)
              }}
              disabled={saving}
              placeholder="Amount"
              className="flex-1 bg-transparent text-sm text-ink outline-none border-b border-ink/30 focus:border-ink py-0.5"
            />
          </div>
          <div className="flex items-center gap-1">
            {BUDGET_TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setDraftType(t.value)}
                className={`flex-1 text-xs px-2 py-1 rounded border transition-colors ${
                  draftType === t.value
                    ? 'border-ink bg-ink text-white'
                    : 'border-border text-muted hover:bg-warm'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-end gap-1 pt-1">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs text-muted px-2 py-1 hover:bg-warm rounded transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={commit}
              disabled={saving}
              className="text-xs px-2 py-1 rounded bg-ink text-white hover:bg-ink/90 transition-colors disabled:opacity-50"
            >
              Save
            </button>
          </div>
        </div>
      </DropdownPopover>
    </>
  )
}
