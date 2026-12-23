import type { CandidateDTO } from '../../../types'
import type { CandidateSort } from './column-types'

export function sortCandidates(rows: CandidateDTO[], sort: CandidateSort): CandidateDTO[] {
  return [...rows].sort((a, b) => {
    const left = a[sort.by]
    const right = b[sort.by]
    if (left == null && right == null) return a.id.localeCompare(b.id)
    if (left == null) return 1
    if (right == null) return -1

    const compared =
      typeof left === 'number' ? left - Number(right) : String(left).localeCompare(String(right))

    return (sort.order === 'asc' ? compared : -compared) || a.id.localeCompare(b.id)
  })
}
