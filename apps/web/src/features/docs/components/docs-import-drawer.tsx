import { SelectMenu } from '@/shared/components/select-menu'
import { Modal } from '@/shared/components/modal'
import { useState } from 'react'
import { useDocImport } from '../hooks/use-doc-import'
import type { DocInfo, DocTagInfo } from '@agencyos/types'

interface DocsImportDrawerProps {
  open: boolean
  onClose: () => void
  docs: DocInfo[]
  tags: DocTagInfo[]
  onImported?: (rootDocId: string | undefined) => void
}

export function DocsImportDrawer({ open, onClose, docs, tags, onImported }: DocsImportDrawerProps) {
  const [file, setFile] = useState<File | null>(null)
  const [parentId, setParentId] = useState<string>('')
  const [tagIds, setTagIds] = useState<string[]>([])
  const importMutation = useDocImport()

  const flatDocs = flatten(docs)

  async function handleSubmit() {
    if (!file) return
    try {
      const result = await importMutation.mutateAsync({
        file,
        parentId: parentId || null,
        tagIds: tagIds.length > 0 ? tagIds : undefined,
      })
      onImported?.(result.createdDocIds[0])
      setFile(null)
      setParentId('')
      setTagIds([])
      onClose()
    } catch {
      // useDocImport already toasts the error
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      unstyled
      ariaLabelledBy="docs-import-title"
      closeOnEscape={!importMutation.isPending}
      closeOnBackdropClick={!importMutation.isPending}
      className="fixed inset-0 flex justify-end bg-black/40"
    >
      <div className="h-full w-[480px] max-w-full bg-white shadow-xl flex flex-col">
        <header className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <h2 id="docs-import-title" className="text-lg font-semibold text-ink">
            Import from Docmost
          </h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-muted hover:text-ink transition-colors p-1 rounded"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          <p className="text-xs text-muted mb-5">
            Upload a Docmost space export (.zip). Pages and images are preserved.
          </p>

          <label className="block mb-4">
            <span className="text-xs font-medium text-ink">Zip file</span>
            <input
              type="file"
              accept=".zip,application/zip"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="mt-1 block w-full text-sm"
            />
          </label>

          <label className="block mb-4">
            <span className="text-xs font-medium text-ink">Parent doc (optional)</span>
            <SelectMenu
              value={parentId}
              onChange={setParentId}
              options={[
                { value: '', label: '— None (top level) —' },
                ...flatDocs.map((d) => ({
                  value: d.id,
                  label: `${'  '.repeat(d.depth)}${d.title}`,
                })),
              ]}
              ariaLabel="Parent doc"
              searchable
              className="mt-1 w-full"
            />
          </label>

          {tags.length > 0 && (
            <fieldset className="mb-4">
              <legend className="text-xs font-medium text-ink mb-1">Tags (optional)</legend>
              <div className="flex flex-wrap gap-1.5">
                {tags.map((t) => {
                  const on = tagIds.includes(t.id)
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        setTagIds((ids) => (on ? ids.filter((i) => i !== t.id) : [...ids, t.id]))
                      }
                      className={`text-xs rounded-full px-2 py-0.5 border ${
                        on ? 'bg-ink text-white border-ink' : 'bg-white text-ink border-border'
                      }`}
                    >
                      {t.name}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          )}
        </div>

        <footer className="border-t border-border px-6 py-4 flex justify-end gap-2 shrink-0">
          <button
            onClick={onClose}
            className="text-sm px-3 py-1.5 rounded border border-border"
            disabled={importMutation.isPending}
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!file || importMutation.isPending}
            className="text-sm px-3 py-1.5 rounded bg-ink text-white disabled:opacity-50"
          >
            {importMutation.isPending ? 'Importing…' : 'Import'}
          </button>
        </footer>
      </div>
    </Modal>
  )
}

function flatten(docs: DocInfo[], depth = 0): (DocInfo & { depth: number })[] {
  const out: (DocInfo & { depth: number })[] = []
  for (const d of docs) {
    out.push({ ...d, depth })
    if (d.children?.length) out.push(...flatten(d.children, depth + 1))
  }
  return out
}
