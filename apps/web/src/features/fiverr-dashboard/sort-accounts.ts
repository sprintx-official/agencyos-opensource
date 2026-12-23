import type { Account } from '@agencyos/types'

export function sortAccounts(accounts: Account[], sort: string, order: 'asc' | 'desc'): Account[] {
  const dir = order === 'asc' ? 1 : -1
  const get = (a: Account): string | number => {
    switch (sort) {
      case 'name':
        return a.name.toLowerCase()
      case 'status':
        return a.status
      case 'estimatedValue':
        return a.estimatedValue ?? -Infinity
      case 'lastContactDate':
        return a.lastContactDate ? new Date(a.lastContactDate).getTime() : -Infinity
      case 'nextStepDueAt':
        return a.nextStepDueAt ? new Date(a.nextStepDueAt).getTime() : -Infinity
      default:
        return new Date(a.createdAt).getTime()
    }
  }
  return [...accounts].sort((a, b) => {
    const av = get(a)
    const bv = get(b)
    if (av < bv) return -1 * dir
    if (av > bv) return 1 * dir
    return 0
  })
}
