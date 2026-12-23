import { useMemo } from 'react'
import { useAllUsers } from '@/shared/hooks/use-all-users'
import { MultiEnumEditor, type EditorProps } from '@/shared/components/filter'
import type { UserInfo } from '@agencyos/types'

export function MultiAssigneeEditor(props: EditorProps) {
  const { data = [] } = useAllUsers<UserInfo>()
  const options = useMemo(() => {
    const sorted = [...data].sort((a, b) => {
      const aActive = a.status === 'ACTIVE' ? 0 : 1
      const bActive = b.status === 'ACTIVE' ? 0 : 1
      if (aActive !== bActive) return aActive - bActive
      return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`)
    })
    return sorted.map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName}`.trim() }))
  }, [data])
  return <MultiEnumEditor {...props} options={options} searchable />
}
