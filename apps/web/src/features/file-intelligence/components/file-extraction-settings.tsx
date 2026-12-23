import { QueueDashboardCard } from './settings/queue-dashboard-card'
import { ExtractorVersionCard } from './settings/extractor-version-card'
import { RecentFailuresCard } from './settings/recent-failures-card'
import { BackfillCard } from './settings/backfill-card'

export function FileExtractionSettings() {
  return (
    <div className="space-y-6 max-w-5xl">
      <header>
        <h1
          className="text-xl text-ink"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          File Extraction
        </h1>
        <p className="text-sm text-muted mt-1">
          Every uploaded file is extracted into structured content for AI consumption. Manage queue,
          retry failures, trigger backfill.
        </p>
      </header>
      <QueueDashboardCard />
      <ExtractorVersionCard />
      <RecentFailuresCard />
      <BackfillCard />
    </div>
  )
}
