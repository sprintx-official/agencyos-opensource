import type { JobOpeningDTO } from '../../types'

const dateOpts: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' }

export function CandidateJobOpeningDetails({ opening }: { opening: JobOpeningDTO }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <h4 className="text-sm font-semibold text-ink mb-2">Job Opening Details</h4>
      <div className="space-y-1 text-sm text-muted">
        <p>
          <span className="font-medium text-ink">Position:</span> {opening.positionTitle ?? '—'}
        </p>
        <p>
          <span className="font-medium text-ink">Quantity:</span> {opening.quantity}
        </p>
        {opening.deadline && (
          <p>
            <span className="font-medium text-ink">Deadline:</span>{' '}
            {new Date(opening.deadline).toLocaleDateString('en-US', dateOpts)}
          </p>
        )}
        {opening.description && (
          <p>
            <span className="font-medium text-ink">Description:</span>{' '}
            {opening.description.slice(0, 100)}
            {opening.description.length > 100 ? '…' : ''}
          </p>
        )}
      </div>
    </div>
  )
}
