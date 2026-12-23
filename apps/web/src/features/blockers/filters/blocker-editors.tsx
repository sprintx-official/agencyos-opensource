import { useMemo } from 'react'
import { SingleEnumEditor, type EditorProps } from '@/shared/components/filter'
import { useTeamsQuery } from '@/features/teams/hooks/use-teams-query'
import { useBlockerProjects, useBlockerUsers } from '../hooks/use-blockers'

export function SingleAssigneeEditor(props: EditorProps) {
  const { data = [] } = useBlockerUsers()
  const { data: teams = [] } = useTeamsQuery()
  const options = useMemo(() => {
    const teamOptions = teams.map((t) => ({
      value: `team:${t.id}`,
      label: t.name,
      group: 'Teams',
    }))
    const userOptions = data
      .filter((u) => u.status === 'ACTIVE')
      .map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName}`.trim(), group: 'People' }))
    return [...teamOptions, ...userOptions]
  }, [data, teams])
  return <SingleEnumEditor {...props} options={options} />
}

export function SingleProjectEditor(props: EditorProps) {
  const { data } = useBlockerProjects()
  const options = useMemo(() => (data ?? []).map((p) => ({ value: p.id, label: p.name })), [data])
  return <SingleEnumEditor {...props} options={options} />
}
