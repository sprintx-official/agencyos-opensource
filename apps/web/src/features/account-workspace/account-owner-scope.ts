import type { AccountFilterCondition } from '@agencyos/validation'

export type AccountOwnerScope = 'all' | 'me'

export const OWNER_SCOPE_PARAM = 'owner'

const OWNER_ME_CONDITION_ID = 'owner-me'

export function ownerScopeFromParam(raw: string | null): AccountOwnerScope {
  return raw === 'me' ? 'me' : 'all'
}

export function ownerScopeCondition(scope: AccountOwnerScope): AccountFilterCondition | null {
  if (scope !== 'me') return null

  // 'me' is resolved by the API, so the client does not need its own user id.
  return { id: OWNER_ME_CONDITION_ID, field: 'owner', op: 'is_any_of', value: ['me'] }
}

export function withOwnerScope(params: URLSearchParams, scope: AccountOwnerScope): URLSearchParams {
  const next = new URLSearchParams(params)
  if (scope === 'me') next.set(OWNER_SCOPE_PARAM, 'me')
  else next.delete(OWNER_SCOPE_PARAM)
  return next
}
