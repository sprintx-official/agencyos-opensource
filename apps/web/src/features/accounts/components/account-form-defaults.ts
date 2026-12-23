import type { z } from 'zod'
import type { createAccountSchema, updateAccountSchema } from '@agencyos/validation'
import type { Account } from '@agencyos/types'

export type CreateAccountForm = z.infer<typeof createAccountSchema>
export type UpdateAccountForm = z.infer<typeof updateAccountSchema>

export function buildAccountFormDefaults(account?: Account): CreateAccountForm {
  if (account) {
    return {
      name: account.name,
      email: account.email || '',
      phone: account.phone || '',
      country: account.country || '',
      status: account.status,
      platforms: account.platforms || [],
      notes: account.notes || '',
      tagIds: account.tags?.map((t) => t.id) || [],
      source: account.source || '',
      direction: account.direction ?? undefined,
      contactedAt: account.contactedAt?.split('T')[0] || '',
      links: account.links ?? [],
      lostReason: account.lostReason ?? null,
      lostNote: account.lostNote ?? '',
    }
  }
  return {
    name: '',
    email: '',
    phone: '',
    country: '',
    status: 'PROSPECT',
    platforms: [],
    notes: '',
    tagIds: [],
    primaryOwnerId: '',
    source: '',
    direction: undefined,
    contactedAt: new Date().toISOString().slice(0, 10),
    links: [],
    lostReason: null,
    lostNote: '',
  }
}
