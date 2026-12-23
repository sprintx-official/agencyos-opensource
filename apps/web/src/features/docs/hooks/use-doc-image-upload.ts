import { useCallback, type RefObject } from 'react'
import { toast } from 'sonner'
import { api } from '@/shared/lib/api'
import type { EditorView } from '@tiptap/pm/view'
import { PENDING_ATTACHMENT_PREFIX } from '../extensions/doc-image'

// Placeholders are matched by id after upload, so a doc switch mid-upload makes the swap a no-op rather than landing in the wrong doc.
export function useDocImageUpload(selectedDocIdRef: RefObject<string | null>) {
  return useCallback(
    async function uploadAndInsertImages(view: EditorView, files: File[]) {
      const imageType = view.state.schema.nodes.image
      if (!imageType) return

      const docIdAtPaste = selectedDocIdRef.current
      if (!docIdAtPaste) return

      const placeholders = files.map((file) => ({
        id: `${PENDING_ATTACHMENT_PREFIX}${crypto.randomUUID()}`,
        file,
      }))

      let tr = view.state.tr
      for (const p of placeholders) {
        tr = tr.replaceSelectionWith(
          imageType.create({ attachmentId: p.id, alt: p.file.name ?? '' }),
        )
      }
      view.dispatch(tr)

      const toastId = toast.loading(
        files.length > 1 ? `Uploading ${files.length} images…` : 'Uploading image…',
      )

      try {
        const fd = new FormData()
        for (const p of placeholders) fd.append('files', p.file)
        fd.append('docId', docIdAtPaste)
        const res = await api.post<{ data: { id: string }[] }>('/uploads', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
        const attachments = res.data.data

        const swap = view.state.tr
        let swapped = 0
        view.state.doc.descendants((node, pos) => {
          if (node.type !== imageType) return
          const idx = placeholders.findIndex((p) => p.id === node.attrs.attachmentId)
          if (idx === -1) return
          const att = attachments[idx]
          if (!att) return
          swap.setNodeMarkup(pos, undefined, { ...node.attrs, attachmentId: att.id })
          swapped++
        })
        if (swapped > 0) view.dispatch(swap)

        toast.success(files.length > 1 ? `${files.length} images uploaded` : 'Image uploaded', {
          id: toastId,
        })
      } catch {
        const cleanup = view.state.tr
        const ids = new Set(placeholders.map((p) => p.id))
        const removals: { from: number; to: number }[] = []
        view.state.doc.descendants((node, pos) => {
          if (node.type === imageType && ids.has(node.attrs.attachmentId)) {
            removals.push({ from: pos, to: pos + node.nodeSize })
          }
        })
        // Reverse order keeps earlier positions valid while deleting.
        for (const r of removals.reverse()) cleanup.delete(r.from, r.to)
        if (removals.length > 0) view.dispatch(cleanup)
        toast.error('Failed to upload image', { id: toastId })
      }
    },
    [selectedDocIdRef],
  )
}
