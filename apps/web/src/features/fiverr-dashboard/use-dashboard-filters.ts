import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import type { DateRange, DateRangePreset, DashboardFilters } from './types'

function isoDate(d: Date): string {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function rangeFromPreset(preset: DateRangePreset, fromParam?: string, toParam?: string): DateRange {
  const today = new Date()

  if (preset === 'custom' && fromParam && toParam) {
    return { preset, from: fromParam, to: toParam }
  }
  if (preset === 'today') {
    return { preset, from: isoDate(today), to: isoDate(today) }
  }
  if (preset === 'yesterday') {
    const y = new Date(today)
    y.setDate(y.getDate() - 1)
    return { preset, from: isoDate(y), to: isoDate(y) }
  }
  if (preset === 'last7') {
    const start = new Date(today)
    start.setDate(start.getDate() - 6)
    return { preset, from: isoDate(start), to: isoDate(today) }
  }
  if (preset === 'last30') {
    const start = new Date(today)
    start.setDate(start.getDate() - 29)
    return { preset, from: isoDate(start), to: isoDate(today) }
  }
  if (preset === 'lastMonth') {
    const first = new Date(today.getFullYear(), today.getMonth() - 1, 1)
    const last = new Date(today.getFullYear(), today.getMonth(), 0)
    return { preset, from: isoDate(first), to: isoDate(last) }
  }
  if (preset === 'thisQuarter') {
    const q = Math.floor(today.getMonth() / 3)
    const first = new Date(today.getFullYear(), q * 3, 1)
    return { preset, from: isoDate(first), to: isoDate(today) }
  }
  // thisMonth (default)
  const first = new Date(today.getFullYear(), today.getMonth(), 1)
  return { preset: 'thisMonth', from: isoDate(first), to: isoDate(today) }
}

export function useDashboardFilters() {
  const [params, setParams] = useSearchParams()
  const queryClient = useQueryClient()

  const presetParam = (params.get('preset') as DateRangePreset | null) ?? 'thisMonth'
  const fromParam = params.get('from') ?? undefined
  const toParam = params.get('to') ?? undefined
  const includeExcludedParam = params.get('includeExcluded') === '1'

  const filters = useMemo<DashboardFilters>(
    () => ({
      range: rangeFromPreset(presetParam, fromParam, toParam),
      channelIds: [],
      includeExcluded: includeExcludedParam,
    }),
    [presetParam, fromParam, toParam, includeExcludedParam],
  )

  const setPreset = useCallback(
    (preset: DateRangePreset) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.set('preset', preset)
          if (preset !== 'custom') {
            next.delete('from')
            next.delete('to')
          }
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  const setCustomRange = useCallback(
    (from: string, to: string) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.set('preset', 'custom')
          next.set('from', from)
          next.set('to', to)
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  const toggleIncludeExcluded = useCallback(() => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (next.get('includeExcluded') === '1') next.delete('includeExcluded')
        else next.set('includeExcluded', '1')
        return next
      },
      { replace: true },
    )
  }, [setParams])

  const refetch = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['fiverr-dashboard'] })
  }, [queryClient])

  return { filters, setPreset, setCustomRange, toggleIncludeExcluded, refetch }
}
