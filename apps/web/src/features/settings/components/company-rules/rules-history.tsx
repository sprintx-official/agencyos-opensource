import { toast } from 'sonner'
import type { PolicyKey } from '@agencyos/validation'
import { extractErrorMessage } from '@/shared/lib/api'
import { formatDateOnly } from '@/shared/lib/date-only'
import { useCancelPolicyChange, usePolicyHistory } from '../../hooks/use-policy-admin'
import { formatRuleValue, RULE_LABELS } from './rule-fields'

export function RulesHistory() {
  const { data: entries = [], isLoading, isError } = usePolicyHistory()
  const cancel = useCancelPolicyChange()

  return (
    <div className="bg-white border border-border rounded-xl">
      <div className="px-6 py-4 border-b border-border">
        <h2 className="text-sm font-semibold text-ink uppercase tracking-wider">Change history</h2>
      </div>
      <div className="divide-y divide-border">
        {entries.length === 0 && (
          <p className="px-6 py-4 text-sm text-muted">
            {isLoading
              ? 'Loading…'
              : isError
                ? 'Could not load the history.'
                : 'No changes yet. Every rule is at its default.'}
          </p>
        )}
        {entries.map((entry) => (
          <div key={entry.id} className="px-6 py-3">
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs text-muted">
                {entry.createdByName} · {new Date(entry.createdAt).toLocaleString()} · applies from{' '}
                {formatDateOnly(entry.effectiveFrom)}
                {entry.cancelledAt && ` · cancelled by ${entry.cancelledByName}`}
              </p>
              {entry.cancellable && (
                <button
                  type="button"
                  disabled={cancel.isPending}
                  onClick={() =>
                    cancel.mutate(entry.id, {
                      onSuccess: () => toast.success('Scheduled change cancelled'),
                      onError: (err) => toast.error(extractErrorMessage(err, 'Cancel failed')),
                    })
                  }
                  className="cursor-pointer text-xs font-medium text-ink hover:underline disabled:opacity-40"
                >
                  Cancel change
                </button>
              )}
            </div>
            <ul
              className={`mt-1 text-sm ${entry.cancelledAt ? 'text-muted line-through' : 'text-ink'}`}
            >
              {entry.changes.map((change) => (
                <li key={change.key}>
                  {RULE_LABELS[change.key as PolicyKey] ?? change.key}:{' '}
                  {formatRuleValue(change.key, change.from)} →{' '}
                  {formatRuleValue(change.key, change.to)}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}
