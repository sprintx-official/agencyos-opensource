import { useState, useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { timeAgo } from '@/shared/lib/utils'
import { useDebounce } from '@/shared/hooks/use-debounce'
import { OpportunityInboxFilters } from './opportunity-inbox-filters'
import { useHideFinance, FINANCE_MASK } from '@/shared/components/money'
import { LostReasonDialog } from './lost-reason-dialog'
import { useOpportunityPageQuery, useUpdateOpportunityStatus } from '../api'
import type { OpportunityInfo } from '../types'

const PAGE_SIZE = 20

interface OpportunityInboxProps {
  onPromote: (id: string) => void
  onOpportunityClick: (opportunity: OpportunityInfo) => void
}

export function OpportunityInbox({ onPromote, onOpportunityClick }: OpportunityInboxProps) {
  const queryClient = useQueryClient()
  const hideFinance = useHideFinance()

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [skills, setSkills] = useState('')
  const [minBudget, setMinBudget] = useState('')
  const [maxBudget, setMaxBudget] = useState('')
  const [jobType, setJobType] = useState<'All' | 'Fixed' | 'Hourly'>('All')
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebounce(search, 300)
  const debouncedSkills = useDebounce(skills, 300)
  const prevSearchRef = useRef(search)
  const [ctxMenu, setCtxMenu] = useState<{
    opportunity: OpportunityInfo
    x: number
    y: number
  } | null>(null)
  const [skipPrompt, setSkipPrompt] = useState<OpportunityInfo | null>(null)

  useEffect(() => {
    if (prevSearchRef.current !== debouncedSearch) {
      prevSearchRef.current = debouncedSearch
      setPage(1)
    }
  }, [debouncedSearch])

  const queryParams: Record<string, string> = {
    page: String(page),
    limit: String(PAGE_SIZE),
    status: 'INBOX',
  }
  if (debouncedSearch) queryParams.search = debouncedSearch
  if (category) queryParams.category = category
  if (debouncedSkills) queryParams.skills = debouncedSkills
  if (minBudget) queryParams.minBudget = minBudget
  if (maxBudget) queryParams.maxBudget = maxBudget

  const { data: opportunityPage, isLoading } = useOpportunityPageQuery(
    ['opportunities-inbox', queryParams],
    queryParams,
  )

  const rawOpportunities = opportunityPage?.data ?? []

  // TODO(maintainer 2026-11-18): move the job type filter server-side once the API supports it
  const opportunities =
    jobType === 'All'
      ? rawOpportunities
      : rawOpportunities.filter((b) => b.budgetType === jobType.toUpperCase())

  const totalPages = opportunityPage?.pagination.totalPages ?? 1
  const total = opportunityPage?.pagination.total ?? 0

  const skipMutation = useUpdateOpportunityStatus({
    onSuccess: () => {
      toast.success('Opportunity skipped')
      queryClient.invalidateQueries({ queryKey: ['opportunities-inbox'] })
      queryClient.invalidateQueries({ queryKey: ['opportunities-inbox-count'] })
      queryClient.invalidateQueries({ queryKey: ['opportunities-pipeline'] })
      queryClient.invalidateQueries({ queryKey: ['fiverr-dashboard'] })
      setSkipPrompt(null)
    },
    onError: () => toast.error('Failed to skip opportunity'),
  })

  function handleContextMenu(e: React.MouseEvent, opportunity: OpportunityInfo) {
    e.preventDefault()
    setCtxMenu({
      opportunity,
      x: Math.min(e.clientX, window.innerWidth - 200),
      y: Math.min(e.clientY, window.innerHeight - 180),
    })
  }

  function getClientCountry(opportunity: OpportunityInfo): string | null {
    if (!opportunity.metadata) return null
    const country =
      (opportunity.metadata as Record<string, unknown>).clientCountry ||
      (opportunity.metadata as Record<string, unknown>).client_country ||
      (opportunity.metadata as Record<string, unknown>).country
    return typeof country === 'string' ? country : null
  }

  const hasFilters = !!(search || category || skills || minBudget || maxBudget || jobType !== 'All')

  function resetFilters() {
    setSearch('')
    setCategory('')
    setSkills('')
    setMinBudget('')
    setMaxBudget('')
    setJobType('All')
    setPage(1)
  }

  const itemCls = 'w-full text-left px-3 py-1.5 text-xs text-ink hover:bg-warm transition-colors'

  return (
    <div className="space-y-4">
      <OpportunityInboxFilters
        search={search}
        setSearch={setSearch}
        category={category}
        setCategory={setCategory}
        skills={skills}
        setSkills={setSkills}
        minBudget={minBudget}
        setMinBudget={setMinBudget}
        maxBudget={maxBudget}
        setMaxBudget={setMaxBudget}
        jobType={jobType}
        setJobType={setJobType}
        setPage={setPage}
        total={total}
        hasFilters={hasFilters}
        onReset={resetFilters}
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <div className="animate-spin h-6 w-6 border-2 border-accent border-t-transparent rounded-full" />
        </div>
      ) : opportunities.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-12 h-12 rounded-full bg-warm flex items-center justify-center mb-4">
            <svg
              className="w-5 h-5 text-muted"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              viewBox="0 0 24 24"
            >
              <path d="M22 12h-6l-2 3H10l-2-3H2" />
              <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
            </svg>
          </div>
          <p className="text-sm font-medium text-ink mb-1">Inbox empty</p>
          <p className="text-sm text-muted max-w-sm">
            {hasFilters
              ? 'Try adjusting your search or filters.'
              : 'New opportunities from Upwork will appear here.'}
          </p>
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-surface text-left">
                <th className="px-4 py-2.5 text-[11px] font-medium text-muted uppercase tracking-wider">
                  Title
                </th>
                <th className="px-4 py-2.5 text-[11px] font-medium text-muted uppercase tracking-wider hidden md:table-cell">
                  Category
                </th>
                <th className="px-4 py-2.5 text-[11px] font-medium text-muted uppercase tracking-wider hidden lg:table-cell">
                  Budget
                </th>
                <th className="px-4 py-2.5 text-[11px] font-medium text-muted uppercase tracking-wider hidden lg:table-cell">
                  Skills
                </th>
                <th className="px-4 py-2.5 text-[11px] font-medium text-muted uppercase tracking-wider hidden sm:table-cell">
                  Country
                </th>
                <th className="px-4 py-2.5 text-[11px] font-medium text-muted uppercase tracking-wider text-right">
                  Posted
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {opportunities.map((opportunity) => {
                const country = getClientCountry(opportunity)
                return (
                  <tr
                    key={opportunity.id}
                    className="bg-white hover:bg-warm/50 cursor-pointer transition-colors"
                    onClick={() => onOpportunityClick(opportunity)}
                    onContextMenu={(e) => handleContextMenu(e, opportunity)}
                  >
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-ink line-clamp-1">
                        {opportunity.title}
                      </p>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <span className="text-xs text-muted">{opportunity.category ?? '—'}</span>
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      <span className="text-xs font-medium text-ink">
                        {hideFinance
                          ? FINANCE_MASK
                          : opportunity.budget
                            ? `$${opportunity.budget}`
                            : (opportunity.budgetRaw ?? '—')}
                      </span>
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      <div className="flex flex-wrap gap-1">
                        {opportunity.techStack.slice(0, 3).map((tech) => (
                          <span
                            key={tech}
                            className="text-[10px] px-1.5 py-0.5 bg-warm rounded text-muted font-medium"
                          >
                            {tech}
                          </span>
                        ))}
                        {opportunity.techStack.length > 3 && (
                          <span className="text-[10px] text-muted">
                            +{opportunity.techStack.length - 3}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <span className="text-xs text-muted">{country ?? '—'}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="text-xs text-muted whitespace-nowrap">
                        {opportunity.postedAt
                          ? timeAgo(opportunity.postedAt)
                          : timeAgo(opportunity.createdAt)}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="px-3 py-1.5 text-sm border border-border rounded-lg bg-white text-ink hover:bg-warm disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Previous
          </button>
          <span className="text-sm text-muted px-2">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="px-3 py-1.5 text-sm border border-border rounded-lg bg-white text-ink hover:bg-warm disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Next
          </button>
        </div>
      )}

      {ctxMenu && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setCtxMenu(null)}
          onContextMenu={(e) => {
            e.preventDefault()
            setCtxMenu(null)
          }}
        >
          <div
            className="fixed z-50 bg-white border border-border rounded-lg shadow-lg py-1 w-[180px]"
            style={{ left: ctxMenu.x, top: ctxMenu.y }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              data-manage="opportunities"
              className={itemCls}
              onClick={() => {
                onPromote(ctxMenu.opportunity.id)
                setCtxMenu(null)
              }}
            >
              Save as Opportunity
            </button>
            <button
              className={itemCls}
              onClick={() => {
                onOpportunityClick(ctxMenu.opportunity)
                setCtxMenu(null)
              }}
            >
              View Details
            </button>
            {ctxMenu.opportunity.sourceUrl && (
              <button
                className={itemCls}
                onClick={() => {
                  window.open(ctxMenu.opportunity.sourceUrl!, '_blank')
                  setCtxMenu(null)
                }}
              >
                View on Upwork
              </button>
            )}
            <div className="my-1 border-t border-border" />
            <button
              className="w-full text-left px-3 py-1.5 text-xs text-muted hover:bg-warm transition-colors"
              onClick={() => {
                setSkipPrompt(ctxMenu.opportunity)
                setCtxMenu(null)
              }}
            >
              Skip
            </button>
          </div>
        </div>
      )}

      {skipPrompt && (
        <LostReasonDialog
          mode="skipped"
          opportunityTitle={skipPrompt.title}
          initialReason={skipPrompt.lostReason}
          initialNote={skipPrompt.lostNote}
          isSubmitting={skipMutation.isPending}
          onCancel={() => setSkipPrompt(null)}
          onConfirm={({ lostReason, lostNote }) =>
            skipMutation.mutate({ id: skipPrompt.id, status: 'SKIPPED', lostReason, lostNote })
          }
        />
      )}
    </div>
  )
}
