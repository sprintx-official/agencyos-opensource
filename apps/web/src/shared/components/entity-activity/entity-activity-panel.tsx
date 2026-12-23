import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { PanelRightClose, PanelRightOpen } from 'lucide-react'
import { toast } from 'sonner'
import { UserAvatar } from '@/shared/components/user-avatar'
import { Skeleton } from '@/shared/components/ui/skeleton'
import { useIsUserOnline } from '@/shared/lib/presence-store'
import { fetchTimelinePage } from './entity-activity-api'
import { EntityCommentComposer } from './entity-comment-composer'
import { EntityCommentContent } from './entity-comment-content'
import { EntityCommentReactions } from './entity-comment-reactions'
import {
  flattenEntityTimelinePages,
  type EntityHistoryEntry,
  type EntityTimelineFilter,
} from './entity-comment-types'

interface EntityActivityPanelProps {
  entityId: string
  basePath: string
  cacheKey: string
  commentsCacheKey?: string
  projectId?: string | null
  accountId?: string | null
  canComment?: boolean
  allowInternal?: boolean
  panel?: boolean
  testId?: string
}

const ACTION_LABELS: Record<string, string> = {
  CREATED: 'created this item',
  UPLOADED: 'uploaded a file',
  COMPLETED: 'completed this item',
  UPDATED: 'updated this item',
  ASSIGNED: 'changed the assignee',
  DELETED: 'deleted an item',
}
const FILTERS: Array<{ id: EntityTimelineFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'comments', label: 'Comments' },
  { id: 'history', label: 'History' },
]

function userName(user: EntityHistoryEntry['user']) {
  return user ? `${user.firstName} ${user.lastName}` : 'System'
}

function eventTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function ActivityAvatar({
  user,
  className,
}: {
  user: EntityHistoryEntry['user']
  className?: string
}) {
  const isOnline = useIsUserOnline(user?.id)
  if (!user) return null
  return (
    <UserAvatar
      name={userName(user)}
      src={user.avatarUrl}
      userId={user.id}
      size="sm"
      className={className}
      isOnline={isOnline}
    />
  )
}

export function EntityActivityPanel({
  entityId,
  basePath,
  cacheKey,
  commentsCacheKey = `${cacheKey}-comments`,
  projectId,
  accountId,
  canComment = true,
  allowInternal = false,
  panel = false,
  testId = 'entity-detail-activity',
}: EntityActivityPanelProps) {
  const [filter, setFilter] = useState<EntityTimelineFilter>('all')
  const [collapsed, setCollapsed] = useState(false)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const initiallyScrolledRef = useRef<string | null>(null)
  const timelineQuery = useInfiniteQuery({
    queryKey: [cacheKey, entityId, filter],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => fetchTimelinePage(basePath, filter, pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  })
  const events = useMemo(
    () => flattenEntityTimelinePages(timelineQuery.data?.pages ?? []),
    [timelineQuery.data?.pages],
  )

  useLayoutEffect(() => {
    if (!panel || events.length === 0 || initiallyScrolledRef.current === entityId) return
    const scrollArea = scrollAreaRef.current
    if (!scrollArea) return
    scrollArea.scrollTop = scrollArea.scrollHeight
    initiallyScrolledRef.current = entityId
  }, [entityId, events.length, panel])

  const loadOlder = async () => {
    const result = await timelineQuery.fetchNextPage()
    if (result.isError) toast.error('Failed to load older activity')
  }

  return (
    <section
      data-detail-section="Activity"
      data-testid={testId}
      data-collapsed={panel ? collapsed : undefined}
      className={`group scroll-mt-5 py-4 ${
        panel
          ? `transition-[width] duration-200 lg:flex lg:h-full lg:flex-col lg:overflow-hidden lg:border-l lg:border-border lg:bg-surface lg:py-0 ${collapsed ? 'lg:w-12' : 'lg:w-[392px]'}`
          : ''
      }`}
    >
      <div
        className={`mb-3 flex min-h-7 flex-wrap items-center justify-between gap-2 ${
          panel
            ? 'lg:mb-0 lg:min-h-12 lg:flex-none lg:flex-nowrap lg:border-b lg:border-border lg:px-3'
            : ''
        }`}
      >
        <h2
          className={`text-[11px] font-semibold uppercase tracking-[0.12em] text-muted ${
            panel
              ? `lg:text-[12.5px] lg:normal-case lg:tracking-normal lg:text-ink ${collapsed ? 'lg:hidden' : ''}`
              : ''
          }`}
        >
          Activity
        </h2>
        <div
          className={`flex rounded-lg bg-surface p-0.5 ${panel && collapsed ? 'lg:hidden' : ''}`}
          role="group"
          aria-label="Filter activity"
        >
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] transition-colors ${
                filter === item.id ? 'bg-panel text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        {panel ? (
          <button
            type="button"
            aria-label={collapsed ? 'Expand activity' : 'Collapse activity'}
            onClick={() => setCollapsed((value) => !value)}
            className="hidden size-7 shrink-0 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-warm hover:text-ink lg:grid"
          >
            {collapsed ? (
              <PanelRightOpen className="size-4" />
            ) : (
              <PanelRightClose className="size-4" />
            )}
          </button>
        ) : null}
      </div>
      <div
        ref={scrollAreaRef}
        className={
          panel
            ? `lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:px-4 lg:pb-3 lg:pt-3 ${collapsed ? 'lg:hidden' : ''}`
            : undefined
        }
      >
        {timelineQuery.isLoading ? (
          <div
            className="space-y-4 py-3"
            role="status"
            aria-busy="true"
            aria-label="Loading activity"
          >
            {[0, 1, 2].map((row) => (
              <div key={row} className="flex items-start gap-3">
                <Skeleton className="size-6 shrink-0 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-32" />
                  <Skeleton className="h-3 w-4/5" />
                </div>
              </div>
            ))}
          </div>
        ) : timelineQuery.isError ? (
          <p className="py-8 text-center text-[13px] text-muted">Activity could not be loaded</p>
        ) : events.length === 0 ? (
          <p className="py-8 text-center text-[13px] text-muted">
            {filter === 'comments'
              ? 'No comments yet'
              : filter === 'history'
                ? 'No history yet'
                : 'No activity yet'}
          </p>
        ) : (
          <>
            {timelineQuery.hasNextPage && (
              <div className="mb-2 flex justify-center">
                <button
                  type="button"
                  disabled={timelineQuery.isFetchingNextPage}
                  onClick={() => void loadOlder()}
                  className="cursor-pointer rounded-lg px-3 py-1.5 text-[11px] font-medium text-muted transition hover:bg-surface hover:text-ink disabled:cursor-wait disabled:opacity-60"
                >
                  {timelineQuery.isFetchingNextPage
                    ? 'Loading…'
                    : `Load older ${filter === 'all' ? 'activity' : filter}`}
                </button>
              </div>
            )}
            <div className="relative ml-3 border-l border-border pl-7" data-testid="task-timeline">
              {events.map((event) =>
                event.kind === 'comment' ? (
                  <article
                    key={event.id}
                    data-testid="task-timeline-event"
                    className="relative py-3"
                  >
                    <div data-testid="task-comment-avatar" className="absolute -left-10 top-3">
                      <ActivityAvatar user={event.comment.author} className="ring-4 ring-surface" />
                    </div>
                    <div className="mb-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <strong className="text-[13px] font-semibold text-ink">
                        {event.comment.author.firstName} {event.comment.author.lastName}
                      </strong>
                      <time className="text-[11px] text-muted/60" dateTime={event.occurredAt}>
                        {eventTime(event.occurredAt)}
                      </time>
                      {event.comment.isInternal && (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                          Internal note
                        </span>
                      )}
                    </div>
                    <div
                      data-testid="task-comment-card"
                      className={
                        event.comment.isInternal
                          ? 'rounded-[10px] border border-amber-200 bg-amber-50/40 px-2.5 py-2'
                          : panel
                            ? 'lg:rounded-[10px] lg:border lg:border-border lg:bg-panel lg:px-2.5 lg:py-2'
                            : ''
                      }
                    >
                      <EntityCommentContent comment={event.comment} />
                      <div
                        data-testid="task-comment-reaction-row"
                        className="mt-2 border-t border-border pt-2 [&>div]:mt-0"
                      >
                        <EntityCommentReactions
                          entityId={entityId}
                          basePath={basePath}
                          commentsCacheKey={commentsCacheKey}
                          timelineCacheKey={cacheKey}
                          comment={event.comment}
                          disabled={!canComment}
                        />
                      </div>
                    </div>
                  </article>
                ) : (
                  <div
                    key={event.id}
                    data-testid="task-timeline-event"
                    className="relative flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 py-2 text-[12.5px] text-muted"
                  >
                    {event.history.user ? (
                      <div className="absolute -left-10 top-1.5">
                        <ActivityAvatar user={event.history.user} className="ring-4 ring-surface" />
                      </div>
                    ) : (
                      <span className="absolute -left-[32px] top-[13px] size-2 rounded-full border-2 border-border bg-panel" />
                    )}
                    <strong className="font-medium text-ink/80">
                      {userName(event.history.user)}
                    </strong>
                    <span>
                      {event.history.description ??
                        ACTION_LABELS[event.history.action] ??
                        event.history.action.toLowerCase()}
                    </span>
                    <time className="text-[11px] text-muted/60" dateTime={event.occurredAt}>
                      {eventTime(event.occurredAt)}
                    </time>
                  </div>
                ),
              )}
            </div>
          </>
        )}
      </div>
      <div
        className={
          panel
            ? `lg:flex-none lg:border-t lg:border-border lg:px-4 lg:pb-3 [&>form]:lg:mt-0 [&>form]:lg:border-t-0 [&>form]:lg:pt-3 ${collapsed ? 'lg:hidden' : ''}`
            : undefined
        }
      >
        <EntityCommentComposer
          entityId={entityId}
          basePath={basePath}
          commentsCacheKey={commentsCacheKey}
          timelineCacheKey={cacheKey}
          projectId={projectId}
          accountId={accountId}
          disabled={!canComment}
          allowInternal={allowInternal}
        />
      </div>
    </section>
  )
}
