import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { ColumnPreference, ListViewConfig, ViewKey } from '@agencyos/types'

interface ColumnDefault {
  id: string
  defaultVisible: boolean
  defaultWidth: number
}

function buildDefaults(defs: ColumnDefault[], order: string[]): ColumnPreference[] {
  const byId = new Map(defs.map((d) => [d.id, d]))
  return order
    .filter((id) => byId.has(id))
    .map((id) => {
      const d = byId.get(id)!
      return { id: d.id, visible: d.defaultVisible, width: d.defaultWidth }
    })
}

function mergeWithDefaults(
  saved: ListViewConfig | null,
  defs: ColumnDefault[],
  order: string[],
): ColumnPreference[] {
  const defaults = buildDefaults(defs, order)
  if (!saved) return defaults

  const savedById = new Map(saved.columns.map((c) => [c.id, c]))
  const knownIds = new Set(defs.map((d) => d.id))

  // Saved order first (only known cols), then any newly added cols
  const ordered: ColumnPreference[] = []
  for (const c of saved.columns) {
    if (knownIds.has(c.id)) ordered.push(c)
  }
  for (const d of defaults) {
    if (!savedById.has(d.id)) ordered.push(d)
  }
  return ordered
}

export interface ColumnPreferencesState {
  prefs: ColumnPreference[]
  setOrder: (ids: string[]) => void
  setVisibility: (id: string, visible: boolean) => void
  setWidth: (id: string, width: number) => void
  showAll: () => void
  reset: () => void
}

interface Args {
  viewKey: ViewKey
  defs: ColumnDefault[]
  defaultOrder: string[]
}

export function useColumnPreferences({
  viewKey,
  defs,
  defaultOrder,
}: Args): ColumnPreferencesState {
  const queryClient = useQueryClient()
  const queryKey = useMemo(() => ['user-view-preferences', viewKey] as const, [viewKey])

  const { data: saved } = useQuery<ListViewConfig | null>({
    queryKey,
    queryFn: async () => {
      const res = await api.get(`/user-view-preferences/${viewKey}`)
      return res.data.data ?? null
    },
    staleTime: Infinity,
  })

  const [prefs, setPrefs] = useState<ColumnPreference[]>(() =>
    mergeWithDefaults(saved ?? null, defs, defaultOrder),
  )

  // Re-init on viewKey change so one instance can serve multiple views
  const initializedRef = useRef<ViewKey | null>(null)
  useEffect(() => {
    if (initializedRef.current === viewKey) return
    if (saved !== undefined) {
      setPrefs(mergeWithDefaults(saved ?? null, defs, defaultOrder))
      initializedRef.current = viewKey
    }
  }, [viewKey, saved, defs, defaultOrder])

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const persist = useCallback(
    (next: ColumnPreference[]) => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(() => {
        const config: ListViewConfig = { version: 1, columns: next }
        api
          .put(`/user-view-preferences/${viewKey}`, { config })
          .then(() => {
            queryClient.setQueryData(queryKey, config)
          })
          .catch(() => {
            // soft-fail: changes still apply locally
          })
      }, 350)
    },
    [viewKey, queryKey, queryClient],
  )

  const update = useCallback(
    (updater: (prev: ColumnPreference[]) => ColumnPreference[]) => {
      setPrefs((prev) => {
        const next = updater(prev)
        persist(next)
        return next
      })
    },
    [persist],
  )

  return useMemo(
    () => ({
      prefs,
      setOrder: (ids: string[]) =>
        update((prev) => {
          const byId = new Map(prev.map((c) => [c.id, c]))
          return ids.map((id) => byId.get(id)).filter((c): c is ColumnPreference => Boolean(c))
        }),
      setVisibility: (id: string, visible: boolean) =>
        update((prev) => prev.map((c) => (c.id === id ? { ...c, visible } : c))),
      setWidth: (id: string, width: number) =>
        update((prev) => prev.map((c) => (c.id === id ? { ...c, width } : c))),
      showAll: () => update((prev) => prev.map((c) => ({ ...c, visible: true }))),
      reset: () => {
        const next = buildDefaults(defs, defaultOrder)
        setPrefs(next)
        persist(next)
      },
    }),
    [prefs, update, persist, defs, defaultOrder],
  )
}
