import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import type { PortfolioEntryDetail } from '@agencyos/types'
import type { PortfolioMove } from './portfolio-list-order'

export interface PortfolioListMenuState {
  x: number
  y: number
  entry: PortfolioEntryDetail
  index: number
}

interface PortfolioListMenuProps {
  menu: PortfolioListMenuState
  total: number
  canReorder: boolean
  onClose: () => void
  onMove: (index: number, move: PortfolioMove) => void
  onToggleFeatured: (entry: PortfolioEntryDetail) => void
  onMarkCurrent: (entry: PortfolioEntryDetail) => void
}

const itemCls =
  'w-full px-3 py-1.5 text-left text-xs text-ink transition-colors hover:bg-warm disabled:cursor-not-allowed disabled:opacity-40'

export function PortfolioListMenu({
  menu,
  total,
  canReorder,
  onClose,
  onMove,
  onToggleFeatured,
  onMarkCurrent,
}: PortfolioListMenuProps) {
  const navigate = useNavigate()
  const { entry, index } = menu

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  function run(action: () => void) {
    action()
    onClose()
  }

  const moves: Array<[PortfolioMove, string, boolean]> = [
    ['top', 'Move to top', index === 0],
    ['up', 'Move up', index === 0],
    ['down', 'Move down', index === total - 1],
    ['bottom', 'Move to bottom', index === total - 1],
  ]

  return (
    <div
      className="fixed inset-0 z-40"
      onClick={onClose}
      onContextMenu={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <div
        className="fixed z-50 min-w-[200px] rounded-lg border border-border bg-white py-1 shadow-lg"
        onClick={(event) => event.stopPropagation()}
        role="menu"
        style={{ left: menu.x, top: menu.y }}
      >
        <button
          className={itemCls}
          onClick={() => run(() => navigate(`/portfolio/${entry.id}`))}
          role="menuitem"
        >
          Open
        </button>
        <button
          data-manage="portfolio"
          className={itemCls}
          onClick={() => run(() => onToggleFeatured(entry))}
          role="menuitem"
        >
          {entry.featured ? 'Remove from featured' : 'Feature on website'}
        </button>
        {entry.caseStudyOutdated && (
          <button
            data-manage="portfolio"
            className={itemCls}
            onClick={() => run(() => onMarkCurrent(entry))}
            role="menuitem"
          >
            Mark case study current
          </button>
        )}
        <div className="my-1 border-t border-border" />
        {canReorder ? (
          moves.map(([move, label, disabled]) => (
            <button
              className={itemCls}
              disabled={disabled}
              key={move}
              onClick={() => run(() => onMove(index, move))}
              role="menuitem"
            >
              {label}
            </button>
          ))
        ) : (
          <p className="px-3 py-1.5 text-xs text-muted">Clear filters to reorder</p>
        )}
      </div>
    </div>
  )
}
