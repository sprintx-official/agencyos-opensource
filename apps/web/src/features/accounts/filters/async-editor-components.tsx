import { MultiEnumEditor, type EditorProps } from '@/shared/components/filter'
import { useCountriesMeta, useOwnerOptions, useSalesChannels, useTagsMeta } from './use-filter-meta'

export function OwnerEditor(props: EditorProps) {
  const { data = [] } = useOwnerOptions()
  const options = [
    { value: 'me', label: 'Me' },
    ...data.map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName}`.trim() })),
  ]
  return <MultiEnumEditor {...props} options={options} searchable />
}

export function TagEditor(props: EditorProps) {
  const { data = [] } = useTagsMeta()
  const options = data.map((t) => ({ value: t.id, label: t.name }))
  return <MultiEnumEditor {...props} options={options} searchable />
}

export function CountryEditor(props: EditorProps) {
  const { data = [] } = useCountriesMeta()
  const options = data.map((c) => ({ value: c, label: c }))
  return <MultiEnumEditor {...props} options={options} searchable />
}

export function SalesChannelEditor(props: EditorProps) {
  const { data = [] } = useSalesChannels()
  const options = data.map((c) => ({ value: c.id, label: c.name }))
  return <MultiEnumEditor {...props} options={options} searchable />
}
