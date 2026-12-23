import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { DocumentReferenceKind } from '../extensions/document-blocks'

export interface DocReferenceOption {
  id: string
  label: string
  subtitle?: string
}

interface ReferenceRecord {
  id: string
  title?: string
  firstName?: string
  lastName?: string
  project?: { name: string } | null
}

export function useDocReferenceOptions(kind: DocumentReferenceKind, query: string) {
  const [debouncedQuery, setDebouncedQuery] = useState(query)
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedQuery(query), 180)
    return () => window.clearTimeout(timeout)
  }, [query])

  const result = useQuery({
    queryKey: ['docs', 'reference-picker', kind, debouncedQuery],
    queryFn: async ({ signal }) => {
      const endpoint = kind === 'person' ? '/users' : kind === 'task' ? '/tasks' : '/docs'
      const response = await api.get<{ data: ReferenceRecord[] }>(endpoint, {
        params: {
          search: debouncedQuery || undefined,
          take: 50,
          ...(kind === 'page' ? { allAccessible: true } : {}),
        },
        signal,
      })
      return response.data.data
        .map(
          (record): DocReferenceOption => ({
            id: record.id,
            label:
              kind === 'person'
                ? [record.firstName, record.lastName].filter(Boolean).join(' ')
                : record.title || 'Untitled',
            subtitle: record.project?.name,
          }),
        )
        .filter((option) => option.label.toLowerCase().includes(debouncedQuery.toLowerCase()))
    },
    staleTime: 10_000,
  })

  return { ...result, isPending: result.isPending || query !== debouncedQuery }
}
