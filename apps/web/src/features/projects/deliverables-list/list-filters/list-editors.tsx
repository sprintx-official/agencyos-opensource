import { useMemo } from 'react'
import { MultiEnumEditor, type EditorProps } from '@/shared/components/filter'
import { useProjectOptions, useAssignableUsers } from '@/features/projects/deliverables-list/meta'
import { useAccountOptions } from '@/features/projects/api/projects'
import { useSalesChannelSelectOptions } from '@/features/projects/api/deliverables'

export function MultiAssigneeEditor(props: EditorProps) {
  const { data = [] } = useAssignableUsers()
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

export function MultiProjectEditor(props: EditorProps) {
  const { data = [] } = useProjectOptions()
  const options = useMemo(() => data.map((p) => ({ value: p.id, label: p.name })), [data])
  return <MultiEnumEditor {...props} options={options} searchable />
}

export function MultiAccountEditor(props: EditorProps) {
  const { data = [] } = useAccountOptions(true)
  const options = useMemo(() => data.map((a) => ({ value: a.id, label: a.name })), [data])
  return <MultiEnumEditor {...props} options={options} searchable />
}

export function MultiSalesChannelEditor(props: EditorProps) {
  const { data = [] } = useSalesChannelSelectOptions()
  const options = useMemo(() => data.map((c) => ({ value: c.id, label: c.name })), [data])
  return <MultiEnumEditor {...props} options={options} searchable />
}
