interface DashboardTab {
  key: string
  label: string
  active: boolean
  disabled?: boolean
  comingSoon?: boolean
  onClick?: () => void
}

interface DashboardSwitcherProps {
  tabs: DashboardTab[]
}

export function DashboardSwitcher({ tabs }: DashboardSwitcherProps) {
  return (
    <div className="inline-flex items-center gap-1 p-1 bg-warm border border-border rounded-lg">
      {tabs.map((tab) => {
        const base = 'px-3 py-1.5 text-sm rounded-md transition-colors flex items-center gap-1.5'
        const styles = tab.active
          ? `${base} bg-white text-ink shadow-sm`
          : tab.disabled
            ? `${base} text-muted/60 cursor-not-allowed`
            : `${base} text-muted hover:text-ink`
        return (
          <button
            key={tab.key}
            type="button"
            onClick={tab.onClick}
            disabled={tab.disabled}
            className={styles}
          >
            {tab.label}
            {tab.comingSoon && (
              <span className="text-[10px] uppercase tracking-wider px-1.5 py-px rounded bg-tag-amber text-tag-amber-text">
                Soon
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
