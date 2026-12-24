import { useState } from 'react'
import { Pencil, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmModal } from '@/shared/components/checklist'
import { extractErrorMessage } from '@/shared/lib/api'
import {
  QUESTION_CATEGORY_TAG_COLORS,
  QUESTION_INTERVIEW_TYPE_TAG_COLORS,
} from '@/shared/lib/constants'
import { useDeleteQuestion, useQuestions, useUpdateQuestion } from '../../api'
import type { QuestionCategory, QuestionDTO, QuestionInterviewType } from '../../types'
import { QuestionFormDialog } from './question-form-dialog'
import { HiringFilterPopover } from '../hiring-filter-popover'
import { Badge, QuestionContextMenu } from './question-context-menu'

const CATEGORY_LABEL: Record<QuestionCategory, string> = {
  TECHNICAL: 'Technical',
  BEHAVIORAL: 'Behavioral',
  GENERAL: 'General',
  PROBLEM_SOLVING: 'Problem Solving',
}

const INTERVIEW_TYPE_LABEL: Record<QuestionInterviewType, string> = {
  CALL_INTERVIEW: 'Call Interview',
  TECHNICAL_INTERVIEW: 'Technical Interview',
  FINAL_INTERVIEW: 'Final Interview',
}

const CATEGORY_OPTIONS = Object.entries(CATEGORY_LABEL).map(([value, label]) => ({ value, label }))
const INTERVIEW_TYPE_OPTIONS = Object.entries(INTERVIEW_TYPE_LABEL).map(([value, label]) => ({
  value,
  label,
}))
const STATUS_OPTIONS = [
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' },
]

interface Filters {
  interviewType?: QuestionInterviewType
  category?: QuestionCategory
  isActive?: 'true' | 'false'
  q?: string
}

export function QuestionsPanel() {
  const [filters, setFilters] = useState<Filters>({})
  const [formOpen, setFormOpen] = useState(false)
  const [editQuestion, setEditQuestion] = useState<QuestionDTO | null>(null)
  const [deleteQuestion, setDeleteQuestion] = useState<QuestionDTO | null>(null)
  const [menu, setMenu] = useState<{ question: QuestionDTO; pos: { x: number; y: number } } | null>(
    null,
  )

  const { data, isLoading } = useQuestions(filters)
  const update = useUpdateQuestion()
  const remove = useDeleteQuestion()
  const rows = data ?? []

  const set = (patch: Partial<Filters>) => setFilters((prev) => ({ ...prev, ...patch }))

  async function toggleActive(q: QuestionDTO) {
    try {
      await update.mutateAsync({ id: q.id, body: { isActive: !q.isActive } })
      toast.success(q.isActive ? 'Marked inactive' : 'Marked active')
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Update failed'))
    }
  }

  async function confirmDelete() {
    if (!deleteQuestion) return
    try {
      await remove.mutateAsync(deleteQuestion.id)
      toast.success('Question deleted')
      setDeleteQuestion(null)
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Delete failed'))
    }
  }

  return (
    <div className="flex flex-col gap-4 min-h-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          data-manage="hiring"
          type="button"
          onClick={() => setFormOpen(true)}
          className="inline-flex items-center bg-accent text-white hover:bg-accent/90 rounded-lg h-9 px-4 text-sm font-medium cursor-pointer shrink-0"
        >
          + Add Question
        </button>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted/70 pointer-events-none">
              <Search size={14} />
            </span>
            <input
              value={filters.q ?? ''}
              onChange={(e) => set({ q: e.target.value || undefined })}
              placeholder="Search questions or tags…"
              className="h-9 w-56 sm:w-64 pl-8 pr-3 text-sm rounded-md border border-border bg-white text-ink placeholder:text-muted/70 focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
          <HiringFilterPopover
            label="Category"
            allLabel="All categories"
            options={CATEGORY_OPTIONS}
            value={filters.category}
            onChange={(v) => set({ category: v as QuestionCategory | undefined })}
          />
          <HiringFilterPopover
            label="Interview Type"
            allLabel="All types"
            options={INTERVIEW_TYPE_OPTIONS}
            value={filters.interviewType}
            onChange={(v) => set({ interviewType: v as QuestionInterviewType | undefined })}
          />
          <HiringFilterPopover
            label="Status"
            allLabel="All statuses"
            options={STATUS_OPTIONS}
            value={filters.isActive}
            onChange={(v) => set({ isActive: v as 'true' | 'false' | undefined })}
          />
        </div>
      </div>

      <div className="bg-white border border-border rounded-xl overflow-hidden">
        <div className="overflow-auto max-h-[calc(100dvh-18rem)]">
          <table className="w-full min-w-225">
            <thead>
              <tr className="bg-surface border-b border-border text-left">
                <th className="sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted w-2/5 whitespace-nowrap">
                  Question
                </th>
                <th className="sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Category
                </th>
                <th className="sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Interview Type
                </th>
                <th className="sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Tags
                </th>
                <th className="sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Status
                </th>
                <th className="sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 px-5 text-center text-muted text-sm">
                    Loading…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 px-5 text-center">
                    <p className="text-sm text-ink font-medium">No questions found</p>
                    <p className="text-xs text-muted mt-1">
                      Adjust your filters or add a new question.
                    </p>
                  </td>
                </tr>
              ) : (
                rows.map((q) => (
                  <tr
                    key={q.id}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      setMenu({ question: q, pos: { x: e.clientX, y: e.clientY } })
                    }}
                    className="border-b border-border last:border-b-0 hover:bg-warm/40 transition-colors"
                  >
                    <td className="px-5 py-3">
                      <p className="text-sm text-ink line-clamp-2 wrap-break-word max-w-xl">
                        {q.questionText}
                      </p>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <Badge className={QUESTION_CATEGORY_TAG_COLORS[q.category]}>
                        {CATEGORY_LABEL[q.category]}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <Badge className={QUESTION_INTERVIEW_TYPE_TAG_COLORS[q.interviewType]}>
                        {INTERVIEW_TYPE_LABEL[q.interviewType]}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      {q.tags.length > 0 ? (
                        <div className="flex gap-1">
                          {q.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center rounded-full bg-warm px-2 py-0.5 text-[11px] text-muted"
                            >
                              {tag}
                            </span>
                          ))}
                          {q.tags.length > 3 && (
                            <span className="inline-flex items-center rounded bg-warm px-2 py-0.5 text-[11px] text-muted">
                              +{q.tags.length - 3}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted/60 italic">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          q.isActive ? 'bg-tag-green text-tag-green-text' : 'bg-warm text-muted'
                        }`}
                      >
                        {q.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          data-manage="hiring"
                          type="button"
                          title="Edit question"
                          aria-label="Edit question"
                          onClick={() => setEditQuestion(q)}
                          className="text-muted hover:text-ink hover:bg-warm rounded p-1.5 transition-colors cursor-pointer"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          data-manage="hiring"
                          type="button"
                          title="Delete question"
                          aria-label="Delete question"
                          onClick={() => setDeleteQuestion(q)}
                          className="text-muted hover:text-red-600 hover:bg-red-50 rounded p-1.5 transition-colors cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {menu && (
        <QuestionContextMenu
          question={menu.question}
          position={menu.pos}
          onClose={() => setMenu(null)}
          onEdit={() => setEditQuestion(menu.question)}
          onToggleActive={() => toggleActive(menu.question)}
          onDelete={() => setDeleteQuestion(menu.question)}
        />
      )}

      <QuestionFormDialog open={formOpen} onClose={() => setFormOpen(false)} />
      <QuestionFormDialog
        open={!!editQuestion}
        onClose={() => setEditQuestion(null)}
        question={editQuestion}
      />

      <ConfirmModal
        open={!!deleteQuestion}
        onClose={() => setDeleteQuestion(null)}
        onConfirm={confirmDelete}
        pending={remove.isPending}
        title="Delete question?"
        message="This removes the question from the bank. You can add it again later."
        confirmLabel="Delete"
        danger
      />
    </div>
  )
}
