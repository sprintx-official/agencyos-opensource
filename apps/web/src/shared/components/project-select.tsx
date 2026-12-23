import { SearchSelect } from './search-select'

interface ProjectSelectProps {
  id?: string
  projects: Array<{ id: string; name: string }>
  value: string
  onChange: (value: string) => void
  emptyLabel?: string
  placeholder?: string
  ariaLabel?: string
  disabled?: boolean
  className?: string
  variant?: 'form' | 'cell'
  additionalOptions?: Array<{ id: string; name: string }>
  currentProject?: { id: string; name: string } | null
}

export function ProjectSelect({
  id,
  projects,
  value,
  onChange,
  emptyLabel = 'No project',
  placeholder = emptyLabel,
  ariaLabel = 'Project',
  disabled,
  className,
  variant = 'form',
  additionalOptions = [],
  currentProject,
}: ProjectSelectProps) {
  const options = [...additionalOptions, ...projects]
  if (currentProject?.id === value && !options.some((option) => option.id === value)) {
    options.push(currentProject)
  }
  return (
    <SearchSelect
      id={id}
      options={options}
      value={value}
      onChange={onChange}
      variant={variant}
      emptyLabel={emptyLabel}
      placeholder={placeholder}
      ariaLabel={ariaLabel}
      searchPlaceholder="Search projects…"
      disabled={disabled}
      className={className}
    />
  )
}
