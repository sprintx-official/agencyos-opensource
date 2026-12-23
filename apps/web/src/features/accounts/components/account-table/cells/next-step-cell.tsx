import { EditableCell } from '../../editable-cell'
import type { Account } from '@agencyos/types'

interface NextStepCellProps {
  account: Account
  onFieldUpdate: (id: string, data: Record<string, unknown>) => Promise<void>
}

export function NextStepCell({ account, onFieldUpdate }: NextStepCellProps) {
  const overdue = account.nextStepDueAt && new Date(account.nextStepDueAt).getTime() < Date.now()
  return (
    <div className="min-w-0">
      <EditableCell
        value={account.nextStep || ''}
        onSave={(v) => onFieldUpdate(account.id, { nextStep: v || null })}
        placeholder="—"
      />
      {account.nextStepDueAt && (
        <p className={`text-[10px] ${overdue ? 'text-amber-600' : 'text-muted'}`}>
          due {new Date(account.nextStepDueAt).toLocaleDateString()}
        </p>
      )}
    </div>
  )
}
