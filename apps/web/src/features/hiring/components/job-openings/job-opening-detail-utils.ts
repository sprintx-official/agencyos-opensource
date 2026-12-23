export { statusLabel as candidateStatusLabel } from '../candidates/detail/candidate-detail-utils'

export function formatDate(value: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}
