import { create } from 'zustand'
import {
  replacePendingUpload,
  revokePendingPreview,
  updatePendingUploadProgress,
  type PendingComposerFile,
} from '../components/project-chat/composer-pending-files'

interface ComposerAttachmentsState {
  byScope: Record<string, PendingComposerFile[]>
  addFiles: (scopeKey: string, files: PendingComposerFile[]) => void
  setProgress: (scopeKey: string, fileId: string, progress: number) => void
  replaceFile: (scopeKey: string, fileId: string, file: PendingComposerFile) => void
  removeFile: (scopeKey: string, fileId: string) => void
  removeFiles: (scopeKey: string, fileIds: Set<string>) => void
  clearScope: (scopeKey: string) => void
}

function withScope(
  byScope: Record<string, PendingComposerFile[]>,
  scopeKey: string,
  files: PendingComposerFile[],
): Record<string, PendingComposerFile[]> {
  const next = { ...byScope }
  if (files.length > 0) next[scopeKey] = files
  else delete next[scopeKey]
  return next
}

export const useComposerAttachmentsStore = create<ComposerAttachmentsState>((set, get) => ({
  byScope: {},
  addFiles: (scopeKey, files) =>
    set((s) => ({
      byScope: withScope(s.byScope, scopeKey, [...(s.byScope[scopeKey] ?? []), ...files]),
    })),
  setProgress: (scopeKey, fileId, progress) =>
    set((s) => ({
      byScope: withScope(
        s.byScope,
        scopeKey,
        updatePendingUploadProgress(s.byScope[scopeKey] ?? [], fileId, progress),
      ),
    })),
  replaceFile: (scopeKey, fileId, file) =>
    set((s) => ({
      byScope: withScope(
        s.byScope,
        scopeKey,
        replacePendingUpload(s.byScope[scopeKey] ?? [], fileId, file),
      ),
    })),
  removeFile: (scopeKey, fileId) => get().removeFiles(scopeKey, new Set([fileId])),
  removeFiles: (scopeKey, fileIds) => {
    const current = get().byScope[scopeKey] ?? []
    current.filter((file) => fileIds.has(file.fileId)).forEach((file) => revokePendingPreview(file))
    set((s) => ({
      byScope: withScope(
        s.byScope,
        scopeKey,
        (s.byScope[scopeKey] ?? []).filter((file) => !fileIds.has(file.fileId)),
      ),
    }))
  },
  clearScope: (scopeKey) => {
    ;(get().byScope[scopeKey] ?? []).forEach((file) => revokePendingPreview(file))
    set((s) => ({ byScope: withScope(s.byScope, scopeKey, []) }))
  },
}))
