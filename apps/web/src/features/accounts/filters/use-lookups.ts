import { useMemo } from 'react'
import type { LookupMap } from '@/shared/components/filter'
import { useOwnerOptions, useSalesChannels, useTagsMeta } from './use-filter-meta'

export function useAccountFilterLookups(): LookupMap {
  const { data: tags = [] } = useTagsMeta()
  const { data: owners = [] } = useOwnerOptions()
  const { data: channels = [] } = useSalesChannels()

  return useMemo<LookupMap>(() => {
    const ownersById = new Map<string, string>([
      ['me', 'Me'],
      ...owners.map(
        (u) => [u.id, `${u.firstName} ${u.lastName}`.trim() || u.email || u.id] as [string, string],
      ),
    ])
    return {
      tag: new Map(tags.map((t) => [t.id, t.name])),
      owner: ownersById,
      createdBy: ownersById,
      salesChannel: new Map(channels.map((c) => [c.id, c.name])),
    }
  }, [tags, owners, channels])
}
