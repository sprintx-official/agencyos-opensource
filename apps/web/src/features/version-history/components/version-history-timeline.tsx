import { Loader2 } from 'lucide-react'
import type { VersionHistoryRevisionSummary, VersionHistoryTrigger } from '../types'
import { Button } from '@/shared/components/ui/button'
import { cn } from '@/shared/lib/utils'
import { VersionHistoryContributors } from './version-history-contributors'

interface VersionHistoryTimelineProps {
  revisions: VersionHistoryRevisionSummary[]
  selectedId: string | null
  currentId: string | null
  hasNextPage: boolean
  isFetchingNextPage: boolean
  onLoadMore: () => void
  onSelect: (revisionId: string) => void
}

export function VersionHistoryTimeline({
  revisions,
  selectedId,
  currentId,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  onSelect,
}: VersionHistoryTimelineProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        <ol className="relative before:absolute before:bottom-5 before:left-[18px] before:top-5 before:w-px before:bg-[#deded9]">
          {revisions.map((revision) => {
            const current = revision.id === currentId
            const selected = revision.id === selectedId
            return (
              <li key={revision.id} className="relative pb-1">
                <span
                  className={cn(
                    'absolute left-[13px] top-6 z-10 h-3 w-3 rounded-full border-2 border-white bg-[#c8c8c2] ring-1 ring-[#deded9]',
                    selected && 'bg-[#6c5ce7] ring-[#6c5ce7]',
                  )}
                />
                <div
                  className={cn(
                    'ml-8 w-[calc(100%-2rem)] rounded-xl border border-transparent px-4 py-3 transition-all hover:border-[#e8e8e3] hover:bg-[#f8f8f6]',
                    selected &&
                      'border-[#dcd7ff] bg-[#f3f1ff] shadow-[0_1px_2px_rgba(49,46,87,0.06)]',
                  )}
                >
                  <button
                    type="button"
                    data-version-id={revision.id}
                    aria-current={selected ? 'true' : undefined}
                    className="block w-full text-left"
                    onClick={() => onSelect(revision.id)}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {current ? 'Current Version' : formatVersionDate(revision.createdAt)}
                      </span>
                      {revision.trigger !== 'AUTO' && (
                        <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground ring-1 ring-black/[0.04]">
                          {triggerLabel(revision.trigger)}
                        </span>
                      )}
                    </span>
                    {current && (
                      <span className="mt-1 block text-sm text-foreground">
                        {formatVersionDate(revision.createdAt)}
                      </span>
                    )}
                  </button>
                  <div className="mt-2">
                    <VersionHistoryContributors revision={revision} />
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
        {hasNextPage && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="my-2 w-full"
            disabled={isFetchingNextPage}
            onClick={onLoadMore}
          >
            {isFetchingNextPage && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isFetchingNextPage ? 'Loading…' : 'Load more'}
          </Button>
        )}
      </div>
    </div>
  )
}

function formatVersionDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function triggerLabel(trigger: VersionHistoryTrigger) {
  const labels: Record<VersionHistoryTrigger, string> = {
    API: 'API',
    AUTO: 'Autosaved',
    BASELINE: 'Created',
    IMPORT: 'Imported',
    RESTORE: 'Restored',
  }
  return labels[trigger]
}
