import { Modal } from '@/shared/components/modal'
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, History, Loader2, RotateCcw, X } from 'lucide-react'
import { toast } from 'sonner'
import type { VersionHistorySubject } from '../types'
import { Button } from '@/shared/components/ui/button'
import {
  useRestoreVersionHistory,
  useVersionHistory,
  useVersionHistorySelection,
} from '../hooks/use-version-history'
import { VersionHistoryPreview } from './version-history-preview'
import { VersionHistoryTimeline } from './version-history-timeline'
import '../version-history.css'

interface VersionHistoryViewProps {
  subject: VersionHistorySubject
  currentTitle: string
  onClose: () => void
  onRestored: () => void
}

export function VersionHistoryView({
  subject,
  currentTitle,
  onClose,
  onRestored,
}: VersionHistoryViewProps) {
  const history = useVersionHistory(subject)
  const revisions = useMemo(
    () => history.data?.pages.flatMap((page) => page.data) ?? [],
    [history.data],
  )
  const currentId = revisions[0]?.id ?? null
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [mobileView, setMobileView] = useState<'timeline' | 'preview'>('timeline')
  const [previewMode, setPreviewMode] = useState<'version' | 'changes'>('version')
  const selection = useVersionHistorySelection(subject, selectedId)
  const restore = useRestoreVersionHistory(subject)

  useEffect(() => {
    if (!selectedId && currentId) setSelectedId(currentId)
  }, [currentId, selectedId])

  const selectRevision = (revisionId: string) => {
    setSelectedId(revisionId)
    setMobileView('preview')
  }

  const restoreSelected = async () => {
    if (!selectedId || selectedId === currentId) return
    try {
      await restore.mutateAsync(selectedId)
      toast.success('Version restored')
      onRestored()
      onClose()
    } catch {
      toast.error('Could not restore this version')
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      ariaLabel="Version history"
      unstyled
      data-mobile-view={mobileView}
      className="version-history-view fixed inset-0 z-[100] flex flex-col bg-[#f6f6f4] text-foreground"
    >
      <header className="flex h-[72px] shrink-0 items-center gap-3 border-b border-[#e5e5e1] bg-white px-4 sm:px-6">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f1f0ee] text-[#5f5f5a]">
          <History className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
            Version history
          </p>
          <h1 className="mt-0.5 truncate text-[15px] font-semibold">{currentTitle}</h1>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Close"
          className="rounded-xl text-muted-foreground hover:bg-transparent hover:text-foreground"
          onClick={onClose}
        >
          <X className="h-5 w-5" />
        </Button>
      </header>

      <main className="version-history-layout min-h-0 flex-1">
        <section className="version-history-preview-panel min-h-0 overflow-y-auto bg-[#f6f6f4]">
          <div className="sticky top-0 z-10 flex h-12 items-center border-b bg-white/95 px-3 backdrop-blur md:hidden">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="Back to versions"
              onClick={() => setMobileView('timeline')}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Versions
            </Button>
          </div>
          {selection.isLoading && <LoadingState label="Loading version…" />}
          {selection.error && <ErrorState label="Could not load this version." />}
          {selection.data && (
            <div className="version-history-canvas">
              <div className="version-history-preview-toolbar">
                <p className="text-xs font-medium text-[#686863]">
                  {selection.data.comparison && previewMode === 'changes'
                    ? 'Changes from previous version'
                    : 'Version preview'}
                </p>
                {selection.data.comparison && (
                  <div className="flex flex-wrap items-center justify-end gap-3">
                    {previewMode === 'changes' && (
                      <div
                        aria-label="Change legend"
                        className="flex items-center gap-3 text-[11px] text-muted-foreground"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-[#22a559]" />
                          Added
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-[#dc4c4c]" />
                          Removed
                        </span>
                      </div>
                    )}
                    <div
                      role="group"
                      aria-label="Preview mode"
                      className="inline-flex rounded-lg bg-black/[0.05] p-0.5"
                    >
                      {(['version', 'changes'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          aria-pressed={previewMode === mode}
                          onClick={() => setPreviewMode(mode)}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-all ${
                            previewMode === mode
                              ? 'bg-white text-foreground shadow-sm'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {mode === 'version' ? 'Version' : 'Changes'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div data-testid="version-history-document" className="version-history-document">
                <VersionHistoryPreview
                  content={selection.data.revision.content}
                  comparisonContent={
                    previewMode === 'changes' ? (selection.data.comparison?.content ?? null) : null
                  }
                />
              </div>
            </div>
          )}
          {!selectedId && !history.isLoading && revisions.length === 0 && (
            <EmptyState label="No versions yet." />
          )}
        </section>

        <aside className="version-history-sidebar min-h-0 border-l border-[#e5e5e1] bg-white">
          <div className="border-b border-[#ecece8] px-5 py-4">
            <h2 className="text-sm font-semibold">Version history</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Select a version to preview its changes.
            </p>
          </div>
          {history.isLoading && <LoadingState label="Loading history…" />}
          {history.error && <ErrorState label="Could not load version history." />}
          {!history.isLoading && !history.error && (
            <VersionHistoryTimeline
              revisions={revisions}
              selectedId={selectedId}
              currentId={currentId}
              hasNextPage={Boolean(history.hasNextPage)}
              isFetchingNextPage={history.isFetchingNextPage}
              onLoadMore={() => void history.fetchNextPage()}
              onSelect={selectRevision}
            />
          )}
          <div className="border-t border-[#ecece8] bg-white p-4">
            <Button
              data-manage=""
              type="button"
              className="w-full"
              disabled={!selectedId || selectedId === currentId || restore.isPending}
              onClick={() => void restoreSelected()}
            >
              {restore.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <RotateCcw className="mr-2 h-4 w-4" />
              )}
              {restore.isPending ? 'Restoring…' : 'Restore this version'}
            </Button>
          </div>
        </aside>
      </main>
    </Modal>
  )
}

function LoadingState({ label }: { label: string }) {
  return (
    <div className="flex h-40 items-center justify-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" />
      {label}
    </div>
  )
}

function ErrorState({ label }: { label: string }) {
  return <div className="p-6 text-center text-sm text-destructive">{label}</div>
}

function EmptyState({ label }: { label: string }) {
  return <div className="p-12 text-center text-sm text-muted-foreground">{label}</div>
}
