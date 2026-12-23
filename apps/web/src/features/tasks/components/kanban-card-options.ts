import type { ProjectInfo } from '../types'

export function projectOptions(value: unknown): ProjectInfo[] {
  if (Array.isArray(value)) return value as ProjectInfo[]
  if (!value || typeof value !== 'object' || !('data' in value)) return []
  return Array.isArray(value.data) ? (value.data as ProjectInfo[]) : []
}
