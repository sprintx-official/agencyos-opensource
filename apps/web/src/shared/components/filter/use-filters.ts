import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router'
import type { ZodType } from 'zod'
import { decodeFilters, encodeFilters } from './encode'
import type { FilterCondition } from './types'

interface FilterState<C extends FilterCondition = FilterCondition> {
  conditions: C[]
  search?: string
  page: number
  sort: string
  order: 'asc' | 'desc'
}

export interface LegacyMigrationResult<C extends FilterCondition> {
  conditions: C[]
  consumedKeys: string[]
}

export interface UseFiltersOptions<C extends FilterCondition> {
  schema: ZodType<C[]>
  paramKey?: string
  searchKey?: string
  sortKey?: string
  orderKey?: string
  pageKey?: string
  sortDefault?: string
  orderDefault?: 'asc' | 'desc'
  migrateLegacyParams?: (params: URLSearchParams) => LegacyMigrationResult<C>
}

export interface UseFiltersReturn<C extends FilterCondition> {
  state: FilterState<C>
  encodedFilters: string
  setSearch(q: string | undefined): void
  setPage(n: number): void
  setSort(col: string, order: 'asc' | 'desc'): void
  addCondition(c: Omit<C, 'id'>): void
  updateCondition(id: string, patch: Partial<C>): void
  removeCondition(id: string): void
  clearConditions(): void
}

function genId() {
  return Math.random().toString(36).slice(2, 10)
}

export function useFilters<C extends FilterCondition>(
  opts: UseFiltersOptions<C>,
): UseFiltersReturn<C> {
  const {
    schema,
    paramKey = 'f',
    searchKey = 'q',
    sortKey = 'sort',
    orderKey = 'order',
    pageKey = 'page',
    sortDefault = 'createdAt',
    orderDefault = 'desc',
    migrateLegacyParams,
  } = opts

  const [params, setParams] = useSearchParams()
  const migratedRef = useRef(false)

  // One-shot: translate legacy chip params into the encoded param
  useEffect(() => {
    if (migratedRef.current) return
    migratedRef.current = true
    if (!migrateLegacyParams) return
    if (params.get(paramKey)) return
    const { conditions, consumedKeys } = migrateLegacyParams(params)
    if (conditions.length === 0 && consumedKeys.length === 0) return
    const next = new URLSearchParams(params)
    consumedKeys.forEach((k) => next.delete(k))
    if (conditions.length > 0) next.set(paramKey, encodeFilters(conditions))
    setParams(next, { replace: true })
  }, [params, setParams, migrateLegacyParams, paramKey])

  const conditions = useMemo(
    () => decodeFilters<C>(params.get(paramKey), schema),
    [params, paramKey, schema],
  )

  const state: FilterState<C> = {
    conditions,
    search: params.get(searchKey) || undefined,
    page: parseInt(params.get(pageKey) || '1') || 1,
    sort: params.get(sortKey) || sortDefault,
    order: (params.get(orderKey) || orderDefault) as 'asc' | 'desc',
  }

  const writeConditions = useCallback(
    (next: C[]) => {
      setParams(
        (prev) => {
          const out = new URLSearchParams(prev)
          if (next.length === 0) out.delete(paramKey)
          else out.set(paramKey, encodeFilters(next))
          out.delete(pageKey)
          return out
        },
        { replace: true },
      )
    },
    [setParams, paramKey, pageKey],
  )

  const setSearch = useCallback(
    (q: string | undefined) => {
      setParams(
        (prev) => {
          const out = new URLSearchParams(prev)
          if (!q) out.delete(searchKey)
          else out.set(searchKey, q)
          out.delete(pageKey)
          return out
        },
        { replace: true },
      )
    },
    [setParams, searchKey, pageKey],
  )

  const setPage = useCallback(
    (n: number) => {
      setParams(
        (prev) => {
          const out = new URLSearchParams(prev)
          if (n <= 1) out.delete(pageKey)
          else out.set(pageKey, String(n))
          return out
        },
        { replace: true },
      )
    },
    [setParams, pageKey],
  )

  const setSort = useCallback(
    (col: string, order: 'asc' | 'desc') => {
      setParams(
        (prev) => {
          const out = new URLSearchParams(prev)
          if (col === sortDefault && order === orderDefault) {
            out.delete(sortKey)
            out.delete(orderKey)
          } else {
            out.set(sortKey, col)
            out.set(orderKey, order)
          }
          out.delete(pageKey)
          return out
        },
        { replace: true },
      )
    },
    [setParams, sortKey, orderKey, pageKey, sortDefault, orderDefault],
  )

  const addCondition = useCallback(
    (c: Omit<C, 'id'>) => {
      writeConditions([...conditions, { ...c, id: genId() } as C])
    },
    [conditions, writeConditions],
  )

  const updateCondition = useCallback(
    (id: string, patch: Partial<C>) => {
      writeConditions(conditions.map((c) => (c.id === id ? ({ ...c, ...patch } as C) : c)))
    },
    [conditions, writeConditions],
  )

  const removeCondition = useCallback(
    (id: string) => {
      writeConditions(conditions.filter((c) => c.id !== id))
    },
    [conditions, writeConditions],
  )

  const clearConditions = useCallback(() => writeConditions([]), [writeConditions])

  return {
    state,
    encodedFilters: params.get(paramKey) || '',
    setSearch,
    setPage,
    setSort,
    addCondition,
    updateCondition,
    removeCondition,
    clearConditions,
  }
}
