import { useState, type ChangeEvent, type KeyboardEvent } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/shared/components/modal'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { extractErrorMessage } from '@/shared/lib/api'
import { useCreateQuestion, useUpdateQuestion } from '../../api'
import type { QuestionCategory, QuestionDTO, QuestionInterviewType } from '../../types'
import { DialogFooter, DialogHeader } from '../dialog-chrome'
import { SelectMenu } from '@/shared/components/select-menu'

const CATEGORIES: { value: QuestionCategory; label: string }[] = [
  { value: 'TECHNICAL', label: 'Technical' },
  { value: 'BEHAVIORAL', label: 'Behavioral' },
  { value: 'GENERAL', label: 'General' },
  { value: 'PROBLEM_SOLVING', label: 'Problem Solving' },
]

const INTERVIEW_TYPES: { value: QuestionInterviewType; label: string }[] = [
  { value: 'CALL_INTERVIEW', label: 'Call Interview' },
  { value: 'TECHNICAL_INTERVIEW', label: 'Technical Interview' },
  { value: 'FINAL_INTERVIEW', label: 'Final Interview' },
]

const MAX_LEN = 1000

interface Props {
  open: boolean
  onClose: () => void
  question?: QuestionDTO | null
}

function TagInput({ tags, onChange }: { tags: string[]; onChange: (next: string[]) => void }) {
  const [draft, setDraft] = useState('')

  const commit = (raw: string) => {
    const parts = raw
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
    if (parts.length === 0) return
    const next = [...tags]
    for (const p of parts) if (!next.includes(p)) next.push(p)
    onChange(next)
  }

  const add = () => {
    commit(draft)
    setDraft('')
  }

  // Keep commas in the draft so several tags can be typed; Enter/Add splits on comma.
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    setDraft(e.target.value)
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      add()
    } else if (e.key === 'Backspace' && !draft && tags.length) {
      onChange(tags.slice(0, -1))
    }
  }

  return (
    <div>
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="Add a tag (e.g., javascript, react)"
          className={inputClass}
        />
        <button
          type="button"
          onClick={add}
          disabled={!draft.trim()}
          className="shrink-0 border border-border text-ink hover:bg-warm rounded-lg px-4 text-sm font-medium disabled:opacity-40 disabled:hover:bg-transparent cursor-pointer"
        >
          Add
        </button>
      </div>
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 rounded bg-tag-blue px-2 py-0.5 text-xs font-medium text-tag-blue-text"
            >
              {tag}
              <button
                type="button"
                onClick={() => onChange(tags.filter((t) => t !== tag))}
                className="text-tag-blue-text/70 hover:text-tag-blue-text leading-none"
                aria-label={`Remove ${tag}`}
              >
                &times;
              </button>
            </span>
          ))}
        </div>
      )}
      <p className="text-xs text-muted mt-1.5">
        Press Enter or click Add to add tags (lowercase, separated).
      </p>
    </div>
  )
}

export function QuestionFormDialog({ open, ...props }: Props) {
  if (!open) return null
  return <QuestionFormDialogBody key={props.question?.id ?? 'new'} {...props} />
}

function QuestionFormDialogBody({ onClose, question }: Omit<Props, 'open'>) {
  const isEdit = !!question
  const create = useCreateQuestion()
  const update = useUpdateQuestion()

  const [questionText, setQuestionText] = useState(question?.questionText ?? '')
  const [category, setCategory] = useState<QuestionCategory>(question?.category ?? 'TECHNICAL')
  const [interviewType, setInterviewType] = useState<QuestionInterviewType>(
    question?.interviewType ?? 'TECHNICAL_INTERVIEW',
  )
  const [tags, setTags] = useState<string[]>(question?.tags ?? [])
  const [isActive, setIsActive] = useState(question?.isActive ?? true)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const text = questionText.trim()
    if (!text) {
      setError('Question text is required')
      return
    }
    if (text.length < 10) {
      setError('Question must be at least 10 characters')
      return
    }
    const body = { questionText: text, category, interviewType, tags, isActive }
    try {
      if (isEdit) {
        await update.mutateAsync({ id: question.id, body })
        toast.success('Question updated')
      } else {
        await create.mutateAsync(body)
        toast.success('Question created')
      }
      onClose()
    } catch (err) {
      toast.error(extractErrorMessage(err, isEdit ? 'Update failed' : 'Create failed'))
    }
  }

  const saving = create.isPending || update.isPending

  return (
    <Modal open onClose={onClose}>
      <div className="bg-white rounded-2xl border border-border shadow-lg w-full max-w-lg mx-4 sm:mx-0 max-h-[85vh] overflow-y-auto modal-panel">
        <form onSubmit={handleSubmit}>
          <div className="p-6 space-y-4">
            <DialogHeader title={isEdit ? 'Edit Question' : 'Add New Question'} onClose={onClose} />

            <div>
              <label className={labelClass}>
                Question Text <span className="text-muted">*</span>
              </label>
              <textarea
                className={`${inputClass} min-h-28 resize-y ${error ? 'border-red-400 focus:ring-red-300' : ''}`}
                value={questionText}
                maxLength={MAX_LEN}
                onChange={(e) => {
                  setQuestionText(e.target.value)
                  if (error) setError(null)
                }}
                placeholder="Enter your interview question…"
                aria-invalid={!!error}
              />
              <div className="flex items-center justify-between mt-1">
                {error ? <p className="text-xs text-red-500">{error}</p> : <span />}
                <span className="text-xs text-muted">
                  {questionText.length}/{MAX_LEN} characters
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>
                  Category <span className="text-muted">*</span>
                </label>
                <SelectMenu
                  value={category}
                  options={CATEGORIES}
                  onChange={setCategory}
                  ariaLabel="Category"
                />
              </div>
              <div>
                <label className={labelClass}>
                  Interview Type <span className="text-muted">*</span>
                </label>
                <SelectMenu
                  value={interviewType}
                  options={INTERVIEW_TYPES}
                  onChange={setInterviewType}
                  ariaLabel="Interview Type"
                />
              </div>
            </div>

            <div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded border-border"
                />
                <span className="text-sm text-ink">Active</span>
              </label>
              <p className="text-xs text-muted mt-1">
                Inactive questions won't be used for interview generation.
              </p>
            </div>

            <div>
              <label className={labelClass}>Tags (Optional)</label>
              <TagInput tags={tags} onChange={setTags} />
            </div>
          </div>

          <DialogFooter
            onClose={onClose}
            saving={saving}
            submitLabel={isEdit ? 'Save Changes' : 'Add Question'}
          />
        </form>
      </div>
    </Modal>
  )
}
