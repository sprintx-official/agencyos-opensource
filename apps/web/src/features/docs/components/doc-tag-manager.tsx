import { useState, useRef, useCallback } from 'react'
import type { DocInfo, DocTagInfo } from '@agencyos/types'
import { useClickOutside } from '@/shared/hooks/use-click-outside'
import {
  useCreateDocTag,
  useDeleteDocTag,
  useAssignDocTag,
  useRemoveDocTag,
  useUpdateDocTag,
} from '../hooks/use-doc-tags'
import { DocTagSharePopover } from './doc-tag-share-popover'
import { ColorSwatch } from './doc-tag-color-swatch'

const PRESET_COLORS = [
  '#E05252',
  '#E07B3A',
  '#D4A017',
  '#3A9E5F',
  '#3B7DD8',
  '#7B52C9',
  '#C2547A',
  '#4AACB8',
]

interface DocTagManagerProps {
  doc: DocInfo
  allTags: DocTagInfo[]
  open: boolean
  onClose: () => void
}

interface ContextMenuState {
  x: number
  y: number
  tag: DocTagInfo
}

interface EditState {
  tagId: string
  name: string
  color: string
}

function tagColorStyle(color: string | null): { bg: string; text: string } {
  if (!color) return { bg: '#F5F0EB', text: '#2D2D2A' }
  return { bg: `${color}22`, text: color }
}

function Svg({ children, size = 12 }: { children: React.ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}

export function DocTagManager({ doc, allTags, open, onClose }: DocTagManagerProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const contextMenuRef = useRef<HTMLDivElement>(null)

  const [newName, setNewName] = useState('')
  const [newColor, setNewColor] = useState(PRESET_COLORS[4])
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)
  const [editState, setEditState] = useState<EditState | null>(null)
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const [shareTagId, setShareTagId] = useState<string | null>(null)

  const createTag = useCreateDocTag()
  const deleteTag = useDeleteDocTag()
  const assignTag = useAssignDocTag()
  const removeTag = useRemoveDocTag()
  const updateTag = useUpdateDocTag()

  const docTagIds = new Set((doc.tags ?? []).map((t) => t.id))
  const assignedTags = allTags.filter((t) => docTagIds.has(t.id))
  const availableTags = allTags.filter((t) => !docTagIds.has(t.id))

  const handleClose = useCallback(onClose, [onClose])
  useClickOutside(panelRef, () => {
    if (!contextMenu && !shareTagId) handleClose()
  })
  useClickOutside(contextMenuRef, () => setContextMenu(null))

  if (!open) return null
  function handleContextMenu(e: React.MouseEvent, tag: DocTagInfo) {
    e.preventDefault()
    setContextMenu({ x: e.clientX, y: e.clientY, tag })
  }

  function handleCreate() {
    if (!newName.trim()) return
    createTag.mutate({ name: newName.trim(), color: newColor })
    setNewName('')
    setNewColor(PRESET_COLORS[4])
  }

  function handleDeleteConfirm(tagId: string) {
    deleteTag.mutate(tagId)
    setDeleteConfirmId(null)
    setContextMenu(null)
  }
  function handleEditSave() {
    if (!editState) return
    updateTag.mutate({
      tagId: editState.tagId,
      data: { name: editState.name.trim(), color: editState.color },
    })
    setEditState(null)
    setContextMenu(null)
  }

  return (
    <>
      <div
        ref={panelRef}
        className="absolute z-40 bg-white border border-border rounded-xl shadow-xl flex flex-col top-0 right-0"
        style={{ width: 300, maxHeight: 480 }}
      >
        <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-border flex-shrink-0">
          <span className="text-sm font-semibold text-ink">Tags</span>
          <button
            type="button"
            onClick={onClose}
            className="text-muted hover:text-ink transition-colors p-1 rounded-md hover:bg-surface"
          >
            <Svg size={14}>
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </Svg>
          </button>
        </div>

        <div className="overflow-y-auto flex-1 px-4 py-3 space-y-4">
          {assignedTags.length > 0 && (
            <section>
              <p className="text-[10px] font-medium text-muted uppercase tracking-wider mb-2">
                On this doc
              </p>
              <div className="flex flex-wrap gap-1.5">
                {assignedTags.map((tag) => {
                  const colors = tagColorStyle(tag.color)
                  return (
                    <span
                      key={tag.id}
                      onContextMenu={(e) => handleContextMenu(e, tag)}
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium cursor-context-menu"
                      style={{ background: colors.bg, color: colors.text }}
                    >
                      {tag.name}
                      <button
                        type="button"
                        onClick={() => removeTag.mutate({ docId: doc.id, tagId: tag.id })}
                        className="ml-0.5 opacity-60 hover:opacity-100 transition-opacity"
                      >
                        <Svg size={10}>
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </Svg>
                      </button>
                    </span>
                  )
                })}
              </div>
            </section>
          )}

          {availableTags.length > 0 && (
            <section>
              <p className="text-[10px] font-medium text-muted uppercase tracking-wider mb-2">
                Available
              </p>
              <div className="flex flex-wrap gap-1.5">
                {availableTags.map((tag) => {
                  const colors = tagColorStyle(tag.color)
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onContextMenu={(e) => handleContextMenu(e, tag)}
                      onClick={() => assignTag.mutate({ docId: doc.id, tagId: tag.id })}
                      className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border border-dashed transition-opacity hover:opacity-70"
                      style={{
                        background: colors.bg,
                        color: colors.text,
                        borderColor: colors.text + '55',
                      }}
                    >
                      {tag.name}
                    </button>
                  )
                })}
              </div>
            </section>
          )}

          {allTags.length === 0 && (
            <p className="text-xs text-muted text-center py-2">No tags yet — create one below</p>
          )}

          <section>
            <p className="text-[10px] font-medium text-muted uppercase tracking-wider mb-2">
              Create tag
            </p>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              placeholder="Tag name"
              className="w-full px-3 py-2 border border-border rounded-lg text-xs text-ink placeholder-muted bg-surface outline-none focus:ring-2 focus:ring-ink/20 focus:border-ink/40 transition-all mb-2"
            />
            <div className="flex items-center gap-2 mb-2">
              {PRESET_COLORS.map((c) => (
                <ColorSwatch
                  key={c}
                  color={c}
                  active={newColor === c}
                  size={20}
                  onClick={() => setNewColor(c)}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={handleCreate}
              disabled={!newName.trim() || createTag.isPending}
              className="w-full py-1.5 rounded-lg text-xs font-medium bg-ink text-white hover:bg-accent transition-colors disabled:opacity-40"
            >
              {createTag.isPending ? 'Creating...' : 'Create'}
            </button>
          </section>
        </div>
      </div>

      {contextMenu && (
        <div
          ref={contextMenuRef}
          className="fixed z-50 bg-white border border-border rounded-xl shadow-xl py-1"
          style={{ top: contextMenu.y, left: contextMenu.x, minWidth: 160 }}
        >
          {deleteConfirmId === contextMenu.tag.id ? (
            <div className="px-3 py-2 space-y-2">
              <p className="text-xs text-ink font-medium">Delete "{contextMenu.tag.name}"?</p>
              <div className="flex gap-2">
                <button
                  data-manage="docs"
                  type="button"
                  onClick={() => handleDeleteConfirm(contextMenu.tag.id)}
                  className="flex-1 py-1 rounded-md text-xs font-medium bg-red-600 text-white hover:bg-red-700 transition-colors"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteConfirmId(null)}
                  className="flex-1 py-1 rounded-md text-xs text-muted hover:bg-surface transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : editState?.tagId === contextMenu.tag.id ? (
            <div className="px-3 py-2 space-y-2">
              <input
                type="text"
                value={editState.name}
                onChange={(e) => setEditState({ ...editState, name: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && handleEditSave()}
                autoFocus
                className="w-full px-2 py-1.5 border border-border rounded-lg text-xs text-ink bg-surface outline-none focus:ring-2 focus:ring-ink/20"
              />
              <div className="flex items-center gap-1.5 flex-wrap">
                {PRESET_COLORS.map((c) => (
                  <ColorSwatch
                    key={c}
                    color={c}
                    active={editState.color === c}
                    size={16}
                    onClick={() => setEditState({ ...editState, color: c })}
                  />
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleEditSave}
                  disabled={!editState.name.trim() || updateTag.isPending}
                  className="flex-1 py-1 rounded-md text-xs font-medium bg-ink text-white hover:bg-accent transition-colors disabled:opacity-40"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditState(null)}
                  className="flex-1 py-1 rounded-md text-xs text-muted hover:bg-surface transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                data-manage="docs"
                type="button"
                onClick={() =>
                  setEditState({
                    tagId: contextMenu.tag.id,
                    name: contextMenu.tag.name,
                    color: contextMenu.tag.color ?? PRESET_COLORS[4],
                  })
                }
                className="w-full text-left px-3 py-2 text-xs text-ink hover:bg-surface transition-colors flex items-center gap-2"
              >
                <Svg>
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </Svg>
                Edit
              </button>
              <button
                data-manage="docs"
                type="button"
                onClick={() => {
                  setShareTagId(contextMenu.tag.id)
                  setContextMenu(null)
                }}
                className="w-full text-left px-3 py-2 text-xs text-ink hover:bg-surface transition-colors flex items-center gap-2"
              >
                <Svg>
                  <circle cx="18" cy="5" r="3" />
                  <circle cx="6" cy="12" r="3" />
                  <circle cx="18" cy="19" r="3" />
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                  <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                </Svg>
                Share
              </button>
              <div className="h-px bg-border mx-2 my-0.5" />
              <button
                data-manage="docs"
                type="button"
                onClick={() => setDeleteConfirmId(contextMenu.tag.id)}
                className="w-full text-left px-3 py-2 text-xs text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2"
              >
                <Svg>
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6" />
                  <path d="M14 11v6" />
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                </Svg>
                Delete
              </button>
            </>
          )}
        </div>
      )}

      {shareTagId && (
        <DocTagSharePopover
          tagId={shareTagId}
          open={!!shareTagId}
          onClose={() => setShareTagId(null)}
        />
      )}
    </>
  )
}
