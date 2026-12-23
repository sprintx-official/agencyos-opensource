import type { SettingsSection } from '../sections'

interface Props {
  sections: SettingsSection[]
  active: string
  isMobile: boolean
  onSelect: (id: string) => void
}

export function SettingsNav({ sections, active, isMobile, onSelect }: Props) {
  return (
    <nav
      aria-label="Settings sections"
      className={
        isMobile
          ? 'mb-4 flex gap-1 overflow-x-auto'
          : 'sticky top-4 flex w-44 shrink-0 flex-col gap-0.5 self-start'
      }
    >
      {sections.map((section) => (
        <button
          key={section.id}
          type="button"
          aria-current={section.id === active ? 'page' : undefined}
          onClick={() => onSelect(section.id)}
          className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-2 text-left text-sm ${
            section.id === active
              ? 'bg-warm font-medium text-ink'
              : 'text-muted hover:bg-warm hover:text-ink'
          }`}
        >
          {section.label}
        </button>
      ))}
    </nav>
  )
}
