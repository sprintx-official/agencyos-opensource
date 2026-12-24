import { getInitials } from '@/shared/lib/utils'
import { accountStatusBadge as statusColors, platformStyle } from '@/shared/lib/constants'
import { useMaskCurrency } from '@/shared/components/money'
import type { Account } from '@agencyos/types'
import { AccountPipelineStats } from './account-pipeline-stats'

interface AccountInfoCardProps {
  account: Account
  confirmDelete: boolean
  isDeleting: boolean
  onEdit: () => void
  onDeleteRequest: () => void
  onDeleteCancel: () => void
  onDeleteConfirm: () => void
}

export function AccountInfoCard({
  account,
  confirmDelete,
  isDeleting,
  onEdit,
  onDeleteRequest,
  onDeleteCancel,
  onDeleteConfirm,
}: AccountInfoCardProps) {
  const status = statusColors[account.status] || statusColors.ACTIVE
  const maskCurrency = useMaskCurrency()

  return (
    <>
      <div className="bg-white border border-border rounded-xl p-5">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-4">
            <div
              className="w-12 h-12 rounded-xl bg-warm flex items-center justify-center text-lg text-accent shrink-0"
              style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
            >
              {getInitials(account.name)}
            </div>
            <div>
              <div className="flex items-center gap-2.5 mb-0.5">
                <h2
                  className="text-xl leading-tight"
                  style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
                >
                  {account.name}
                </h2>
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${status.bg} ${status.text}`}
                >
                  {status.label}
                </span>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                {account.email && (
                  <a
                    href={`mailto:${account.email}`}
                    className="flex items-center gap-1.5 text-xs text-muted hover:text-ink transition-colors"
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                      <polyline points="22,6 12,13 2,6" />
                    </svg>
                    {account.email}
                  </a>
                )}
                {account.phone && (
                  <a
                    href={`tel:${account.phone}`}
                    className="flex items-center gap-1.5 text-xs text-muted hover:text-ink transition-colors"
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.62 1h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 8.91a16 16 0 0 0 6 6l.81-.81a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                    </svg>
                    {account.phone}
                  </a>
                )}
                {account.platforms &&
                  account.platforms.length > 0 &&
                  account.platforms.map((p) => {
                    const style = platformStyle[p]
                    if (!style) return null
                    return (
                      <span
                        key={p}
                        className={`text-[10px] px-1.5 py-0.5 rounded-md font-medium ${style.bg} ${style.text}`}
                      >
                        {style.label}
                      </span>
                    )
                  })}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              data-manage="accounts"
              onClick={onEdit}
              className="p-2 border border-border rounded-lg text-muted hover:bg-warm hover:text-ink transition-colors"
              title="Edit account"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
            </button>
            {confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={onDeleteConfirm}
                  disabled={isDeleting}
                  className="text-xs px-3 py-2 bg-tag-red text-tag-red-text font-medium rounded-lg hover:opacity-90 transition-colors disabled:opacity-50"
                >
                  {isDeleting ? 'Deleting...' : 'Confirm'}
                </button>
                <button
                  onClick={onDeleteCancel}
                  className="text-xs px-3 py-2 text-muted hover:text-ink rounded-lg hover:bg-warm transition-colors"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                data-manage="accounts"
                onClick={onDeleteRequest}
                className="p-2 border border-border rounded-lg text-muted hover:bg-tag-red hover:text-tag-red-text hover:border-tag-red transition-colors"
                title="Delete account"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {[
          {
            label: 'Total Revenue',
            value: maskCurrency(account.stats?.totalRevenue, { fallback: '—' }),
          },
          { label: 'Active Projects', value: account.stats?.activeProjects ?? '—' },
          { label: 'Messages', value: account.stats?.totalMessages ?? '—' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-white border border-border rounded-xl p-4 text-center"
          >
            <p
              className="text-xl md:text-2xl"
              style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
            >
              {stat.value}
            </p>
            <p className="text-xs text-muted mt-0.5 uppercase tracking-wider">{stat.label}</p>
          </div>
        ))}
      </div>

      <AccountPipelineStats accountId={account.id} />
    </>
  )
}
