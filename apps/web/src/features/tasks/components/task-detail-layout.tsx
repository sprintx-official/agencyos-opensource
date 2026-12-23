import { useState } from 'react'
import { PanelRight, X } from 'lucide-react'

interface TaskDetailLayoutProps {
  topbar: React.ReactNode
  summary: React.ReactNode
  content: React.ReactNode
  properties: React.ReactNode
  activity: React.ReactNode
  focusMode?: boolean
}

export function TaskDetailLayout({
  topbar,
  summary,
  content,
  properties,
  activity,
  focusMode = false,
}: TaskDetailLayoutProps) {
  const [mobilePropertiesOpen, setMobilePropertiesOpen] = useState(false)

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden bg-white">
      {!focusMode ? topbar : null}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        <div
          data-testid="task-detail-workspace"
          className={`flex min-w-0 flex-none flex-col lg:min-h-0 lg:flex-1 ${
            focusMode ? 'h-full overflow-y-auto' : 'lg:overflow-y-auto'
          }`}
        >
          {!focusMode ? summary : null}
          {!focusMode ? (
            <aside
              data-testid="task-detail-properties"
              data-mobile-open={mobilePropertiesOpen}
              aria-label="Task properties"
              className={`${mobilePropertiesOpen ? 'flex' : 'hidden'} absolute inset-0 z-30 min-h-0 flex-col overflow-y-auto border-l border-border bg-surface p-5 lg:static lg:flex lg:min-h-fit lg:w-auto lg:flex-none lg:overflow-visible lg:border-b lg:border-l-0 lg:bg-white lg:px-8 lg:py-4`}
            >
              <div className="mb-3 flex items-center justify-between lg:hidden">
                <h2 className="text-sm font-semibold text-ink">Task properties</h2>
                <button
                  type="button"
                  aria-label="Close properties"
                  onClick={() => setMobilePropertiesOpen(false)}
                  className="grid size-9 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-warm hover:text-ink"
                >
                  <X className="size-4" />
                </button>
              </div>
              {properties}
            </aside>
          ) : null}
          <main
            data-testid="task-detail-main"
            className={`min-w-0 bg-white px-5 py-5 sm:px-7 lg:px-8 lg:pb-8 lg:pt-5 ${
              focusMode ? 'flex min-h-0 flex-1 flex-col' : 'flex-none'
            }`}
          >
            <div className={`w-full ${focusMode ? 'h-full min-h-0' : ''}`}>{content}</div>
          </main>
        </div>
        {!focusMode ? (
          <div data-testid="task-detail-activity-region" className="flex-none lg:min-h-0">
            {activity}
          </div>
        ) : null}
      </div>
      {!focusMode ? (
        <button
          type="button"
          aria-label="Show properties"
          onClick={() => setMobilePropertiesOpen(true)}
          className="absolute bottom-4 right-4 z-20 grid size-11 cursor-pointer place-items-center rounded-full border border-border bg-white text-ink shadow-lg lg:hidden"
        >
          <PanelRight className="size-4.5" />
        </button>
      ) : null}
    </div>
  )
}
