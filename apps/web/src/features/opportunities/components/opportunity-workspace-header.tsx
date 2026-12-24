import type { OpportunityTab } from '../lib/opportunity-tabs'

interface Props {
  tabs: Array<{ id: OpportunityTab; label: string }>
  activeTab: OpportunityTab
  onTabChange: (tab: OpportunityTab) => void
  inboxCount: number
  canAdd: boolean
  onAdd: () => void
}

export function OpportunityWorkspaceHeader({
  tabs,
  activeTab,
  onTabChange,
  inboxCount,
  canAdd,
  onAdd,
}: Props) {
  return (
    <div className="shrink-0 space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <h1
          className="text-2xl text-ink md:text-3xl"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Opportunities
        </h1>
        {canAdd && (
          <button
            data-manage="opportunities"
            onClick={onAdd}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90"
          >
            Add Opportunity
          </button>
        )}
      </div>
      <div className="flex items-center gap-1 border-b border-border">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={`border-b-2 px-4 py-2 text-sm font-medium transition-colors ${activeTab === tab.id ? 'border-ink text-ink' : 'border-transparent text-muted hover:border-border hover:text-ink'}`}
          >
            {tab.label}
            {tab.id === 'inbox' && inboxCount > 0 && (
              <span className="ml-2 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-white">
                {inboxCount}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
