import { SelectMenu } from '@/shared/components/select-menu'
import { useEmployeeOptions, type EmployeeOptionKind } from '../api/employee-options'

export function EmployeeOptionSelect({
  kind,
  value,
  onChange,
  className,
}: {
  kind: EmployeeOptionKind
  value: string
  onChange: (value: string) => void
  className?: string
}) {
  const query = useEmployeeOptions()
  const label = kind === 'DEPARTMENT' ? 'Department' : 'Designation'
  const configured = (query.data ?? []).filter((option) => option.kind === kind)
  const choices = configured.map(({ name }) => ({ value: name, label: name }))
  if (value && !choices.some((option) => option.value === value)) {
    choices.push({ value, label: `${value} (current)` })
  }

  return (
    <>
      <SelectMenu
        ariaLabel={label}
        value={value}
        options={[{ value: '', label: 'Unassigned' }, ...choices]}
        onChange={onChange}
        disabled={query.isPending || query.isError}
        className={className ?? 'w-full min-w-0!'}
        searchable
      />
      {query.isError ? (
        <span role="alert" className="mt-1 block text-xs text-muted">
          Could not load Employee settings.
        </span>
      ) : !query.isPending && configured.length === 0 ? (
        <span className="mt-1 block text-xs text-muted">Add choices in Employee settings.</span>
      ) : null}
    </>
  )
}
