import { useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { type AccountTab, tabKey } from '../account-tabs'

interface Props {
  tabs: AccountTab[]
  activeKey: string
  onSelect: (key: string) => void
}

const VISIBLE_CONVERSATION_TABS = 5
const MORE_SECTION_IDS = new Set(['teams', 'files', 'docs', 'vault'])

export function AccountTabStrip({ tabs, activeKey, onSelect }: Props) {
  const [overflowOpen, setOverflowOpen] = useState(false)
  const overflowRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!overflowOpen) return
    const close = (e: MouseEvent) => {
      if (!overflowRef.current?.contains(e.target as Node)) setOverflowOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [overflowOpen])

  const conversationTabs = tabs.filter((tab) => tab.kind === 'conversation')
  const sectionTabs = tabs.filter((tab) => tab.kind === 'section' && !MORE_SECTION_IDS.has(tab.id))
  const moreTabs = tabs.filter((tab) => tab.kind === 'section' && MORE_SECTION_IDS.has(tab.id))
  const activeMore = moreTabs.find((tab) => tabKey(tab) === activeKey)
  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!moreOpen) return
    const close = (e: MouseEvent) => {
      if (!moreRef.current?.contains(e.target as Node)) setMoreOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [moreOpen])
  const activeIsHidden = conversationTabs
    .slice(VISIBLE_CONVERSATION_TABS)
    .some((tab) => tabKey(tab) === activeKey)
  const activeHidden = activeIsHidden
    ? conversationTabs.find((tab) => tabKey(tab) === activeKey)
    : undefined

  const pinned = conversationTabs.slice(0, VISIBLE_CONVERSATION_TABS)
  const overflow = conversationTabs.slice(VISIBLE_CONVERSATION_TABS)
  const shown = activeHidden ? [...pinned, activeHidden] : pinned

  const tabClass = (key: string) =>
    `-mb-px shrink-0 border-b-2 px-3 py-2 text-xs font-medium transition-colors ${
      activeKey === key ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'
    }`

  return (
    <div
      role="tablist"
      aria-label="Account views"
      className="flex items-center gap-1 px-4 border-b border-border bg-white overflow-x-auto md:overflow-visible"
    >
      {shown.map((tab) => {
        const key = tabKey(tab)
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={activeKey === key}
            onClick={() => onSelect(key)}
            className={tabClass(key)}
          >
            {tab.label}
          </button>
        )
      })}

      {overflow.length > 0 && (
        <div className="relative shrink-0" ref={overflowRef}>
          <button
            type="button"
            onClick={() => setOverflowOpen((open) => !open)}
            aria-expanded={overflowOpen}
            aria-label={`${overflow.length} more conversations`}
            className="-mb-px flex items-center gap-0.5 border-b-2 border-transparent px-2 py-2 text-xs font-medium text-muted hover:text-ink transition-colors"
          >
            +{overflow.length}
            <ChevronDown className="w-3 h-3" />
          </button>
          {overflowOpen && (
            <div className="absolute left-0 top-full z-20 mt-1 w-56 max-h-72 overflow-y-auto rounded-xl border border-border bg-white py-1 shadow-lg">
              {overflow.map((tab) => {
                const key = tabKey(tab)
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      onSelect(key)
                      setOverflowOpen(false)
                    }}
                    className="w-full truncate px-3 py-1.5 text-left text-xs text-ink hover:bg-warm transition-colors"
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      {conversationTabs.length > 0 && <span className="shrink-0 h-4 w-px bg-border mx-1" />}

      {sectionTabs.map((tab) => {
        const key = tabKey(tab)
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={activeKey === key}
            onClick={() => onSelect(key)}
            className={tabClass(key)}
          >
            {tab.label}
          </button>
        )
      })}

      {moreTabs.length > 0 && (
        <div className="relative shrink-0" ref={moreRef}>
          <button
            type="button"
            role="tab"
            aria-selected={!!activeMore}
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((open) => !open)}
            className={`${tabClass(activeMore ? activeKey : '')} flex items-center gap-0.5`}
          >
            {activeMore ? activeMore.label : 'More'}
            <ChevronDown className="w-3 h-3" />
          </button>
          {moreOpen && (
            <div className="absolute left-0 top-full z-20 mt-1 w-40 rounded-xl border border-border bg-white py-1 shadow-lg">
              {moreTabs.map((tab) => {
                const key = tabKey(tab)
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      onSelect(key)
                      setMoreOpen(false)
                    }}
                    className="w-full truncate px-3 py-1.5 text-left text-xs text-ink hover:bg-warm transition-colors"
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
