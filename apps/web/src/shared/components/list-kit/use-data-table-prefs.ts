import { useCallback, useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import type { ColumnPreference } from '@agencyos/types'
import { useColumnPreferences } from './use-column-preferences'
import type { DataTableColumnPreferences } from './data-table-types'

export interface DataTablePrefsState {
  prefs: ColumnPreference[]
  setOrder: (ids: string[]) => void
  setVisibility: (id: string, visible: boolean) => void
  setWidth: (id: string, width: number) => void
  showAll: () => void
  reset: () => void
  canReorder: boolean
}

interface ColumnDefault {
  id: string
  defaultVisible: boolean
  defaultWidth: number
}

function toDefaults<T>(columns: ColumnDef<T, unknown>[]): ColumnDefault[] {
  return columns.map((c) => ({
    id: c.id as string,
    defaultVisible: c.meta?.defaultVisible ?? true,
    defaultWidth: c.meta?.defaultWidth ?? 150,
  }))
}

function buildStaticPrefs<T>(columns: ColumnDef<T, unknown>[]): ColumnPreference[] {
  return toDefaults(columns).map((d) => ({
    id: d.id,
    visible: d.defaultVisible,
    width: d.defaultWidth,
  }))
}

export function useStaticDataTablePrefs<T>(columns: ColumnDef<T, unknown>[]): DataTablePrefsState {
  const [prefs, setPrefs] = useState<ColumnPreference[]>(() => buildStaticPrefs(columns))

  const setOrder = useCallback((ids: string[]) => {
    setPrefs((prev) => {
      const byId = new Map(prev.map((c) => [c.id, c]))
      return ids.map((id) => byId.get(id)).filter((c): c is ColumnPreference => Boolean(c))
    })
  }, [])

  const setVisibility = useCallback((id: string, visible: boolean) => {
    setPrefs((prev) => prev.map((c) => (c.id === id ? { ...c, visible } : c)))
  }, [])

  const setWidth = useCallback((id: string, width: number) => {
    setPrefs((prev) => prev.map((c) => (c.id === id ? { ...c, width } : c)))
  }, [])

  const showAll = useCallback(() => {
    setPrefs((prev) => prev.map((c) => ({ ...c, visible: true })))
  }, [])

  const reset = useCallback(() => {
    setPrefs(buildStaticPrefs(columns))
  }, [columns])

  return useMemo(
    () => ({ prefs, setOrder, setVisibility, setWidth, showAll, reset, canReorder: false }),
    [prefs, setOrder, setVisibility, setWidth, showAll, reset],
  )
}

export function usePersistedDataTablePrefs<T>(
  columns: ColumnDef<T, unknown>[],
  columnPreferences: DataTableColumnPreferences,
): DataTablePrefsState {
  const defs = useMemo(() => toDefaults(columns), [columns])
  const { prefs, setOrder, setVisibility, setWidth, showAll, reset } = useColumnPreferences({
    viewKey: columnPreferences.viewKey,
    defs,
    defaultOrder: columnPreferences.defaultOrder,
  })

  return useMemo(
    () => ({ prefs, setOrder, setVisibility, setWidth, showAll, reset, canReorder: true }),
    [prefs, setOrder, setVisibility, setWidth, showAll, reset],
  )
}
