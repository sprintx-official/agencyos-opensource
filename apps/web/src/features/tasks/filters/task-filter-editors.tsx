import { useMemo, useState } from 'react'
import { useAllUsers } from '@/shared/hooks/use-all-users'
import { SelectMenu } from '@/shared/components/select-menu'
import { MultiEnumEditor, type EditorProps } from '@/shared/components/filter'
import { useTeamsQuery } from '@/features/teams/hooks/use-teams-query'
import { useProjectsListQuery } from '../hooks/use-task-queries'
import type { UserInfo } from '../types'

const COMPLETION_OPTIONS = [
  { value: 'not_completed', label: 'Not completed' },
  { value: 'completed', label: 'Completed' },
  { value: 'all', label: 'All' },
] as const

export function MultiAssigneeEditor(props: EditorProps) {
  const { data = [] } = useAllUsers<UserInfo>()
  const { data: teams = [] } = useTeamsQuery()
  const options = useMemo(() => {
    const teamOptions = teams.map((t) => ({
      value: `team:${t.id}`,
      label: t.name,
      group: 'Teams',
    }))
    const sorted = [...data].sort((a, b) => {
      const aActive = a.status === 'ACTIVE' ? 0 : 1
      const bActive = b.status === 'ACTIVE' ? 0 : 1
      if (aActive !== bActive) return aActive - bActive
      return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`)
    })
    const userOptions = sorted.map((u) => ({
      value: u.id,
      label: `${u.firstName} ${u.lastName}`.trim(),
      group: 'People',
    }))
    return [...teamOptions, ...userOptions]
  }, [data, teams])
  return <MultiEnumEditor {...props} options={options} searchable />
}

export function MultiProjectEditor(props: EditorProps) {
  const { data } = useProjectsListQuery()
  const [completion, setCompletion] = useState<'all' | 'completed' | 'not_completed'>(
    'not_completed',
  )

  const options = useMemo(() => {
    const projects = data?.data ?? []
    return projects
      .filter((p) => {
        if (completion === 'all') return true
        const done = p.status === 'COMPLETED'
        return completion === 'completed' ? done : !done
      })
      .map((p) => ({ value: p.id, label: p.name }))
  }, [data, completion])

  return (
    <div className="space-y-2 min-w-55">
      <SelectMenu
        ariaLabel="Project completion"
        className="w-full text-sm"
        value={completion}
        onChange={setCompletion}
        options={COMPLETION_OPTIONS}
      />
      <MultiEnumEditor {...props} options={options} searchable />
    </div>
  )
}
