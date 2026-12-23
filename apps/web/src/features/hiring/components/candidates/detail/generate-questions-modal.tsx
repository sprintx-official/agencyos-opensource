import { Modal } from '@/shared/components/modal'
import { useState } from 'react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { inputClass, labelClass } from '@/shared/lib/constants'
import type { QuestionCategory, QuestionInterviewType } from '../../../types'
import { useGenerateQuestions } from '../../../api'
import { GENERATE_CATEGORY_OPTIONS, INTERVIEW_TYPE_LABEL } from '../../interviews/interview-utils'
import { SelectMenu } from '@/shared/components/select-menu'
import { GenerateIcon } from './question-icons'

interface Props {
  interviewId: string
  interviewType: QuestionInterviewType
  hasExisting: boolean
  onClose: () => void
}

export function GenerateQuestionsModal({
  interviewId,
  interviewType,
  hasExisting,
  onClose,
}: Props) {
  const generate = useGenerateQuestions()
  const [count, setCount] = useState(10)
  const [category, setCategory] = useState<'All' | QuestionCategory>('All')

  async function submit() {
    try {
      await generate.mutateAsync({ interviewId, count, category })
      toast.success(hasExisting ? 'Questions regenerated' : 'Questions generated')
      onClose()
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to generate questions'))
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Generate interview questions"
      className="fixed inset-0 z-60 flex items-center justify-center bg-black/40 p-4"
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="px-6 pt-5">
          <h2 className="text-lg font-semibold text-ink">
            {hasExisting ? 'Regenerate Interview Questions' : 'Generate Interview Questions'}
          </h2>
        </header>

        <div className="px-6 py-5 space-y-4">
          <div className="rounded-lg border border-tag-green-text/20 bg-tag-green px-3 py-2.5 text-xs text-tag-green-text">
            <p className="font-semibold">Interview Type: {INTERVIEW_TYPE_LABEL[interviewType]}</p>
            <p className="mt-0.5">
              Questions will be randomly selected from active questions matching this interview
              type. Questions previously asked to this candidate will be excluded.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Number of Questions</label>
              <input
                type="number"
                min={1}
                max={50}
                value={count}
                onChange={(e) => setCount(Math.min(50, Math.max(1, Number(e.target.value) || 1)))}
                className={inputClass}
              />
              <p className="text-xs text-muted mt-1">Recommended: 8-12 questions</p>
            </div>

            <div>
              <label className={labelClass}>Category Filter (Optional)</label>
              <SelectMenu
                value={category}
                options={GENERATE_CATEGORY_OPTIONS}
                onChange={setCategory}
                className="w-full"
                ariaLabel="Question category"
              />
              <p className="text-xs text-muted mt-1">Leave as 'All' for mixed categories</p>
            </div>
          </div>
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-border px-6 py-4">
          <button
            onClick={onClose}
            className="rounded-lg border border-border px-4 h-9 text-sm font-medium text-ink hover:bg-warm cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={generate.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent text-white px-4 h-9 text-sm font-medium hover:bg-accent/90 disabled:opacity-50 cursor-pointer"
          >
            <GenerateIcon size={14} />
            {generate.isPending
              ? 'Generating…'
              : hasExisting
                ? 'Regenerate Questions'
                : 'Generate Questions'}
          </button>
        </footer>
      </div>
    </Modal>
  )
}
