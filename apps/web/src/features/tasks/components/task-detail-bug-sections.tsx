import { Check, Circle, Paperclip, ShieldCheck } from 'lucide-react'
import { DocumentRichEditor } from '@/features/docs/editor'
import type { TaskInfo } from '../types'
import {
  editorCollaboration,
  editorFocusProps,
  type TaskDetailCollaboration,
} from '../collaboration/task-detail-collaboration'
import { EvidenceLinkField } from './evidence-link-field'
import { FilesTab } from './files-tab'
import { getBugRepairProgress, getBugRepairStates } from './task-detail-progress'
import { TaskDetailSection as DetailSection } from './task-detail-section'

const REPAIR_STEPS = [
  { label: 'Reported', target: 'bug-steps' },
  { label: 'Reproduced', target: 'bug-proof' },
  { label: 'Diagnosed', target: 'bug-root-cause' },
  { label: 'Fixed', target: 'bug-fix' },
  { label: 'Verified', target: 'bug-verification' },
] as const

function RepairPath({ task }: { task: TaskInfo }) {
  const progress = getBugRepairProgress(task)
  const states = getBugRepairStates(task)
  const jumpTo = (target: string) =>
    document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="mb-5 rounded-xl border border-border bg-surface/70 px-4 py-3.5">
      <div className="mb-3 flex items-center justify-between gap-4">
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
          Repair path
        </span>
        <span className="text-xs text-muted">{progress.completed} of 5 complete</span>
      </div>
      <div className="grid grid-cols-2 gap-x-1.5 gap-y-2 sm:grid-cols-5">
        {REPAIR_STEPS.map((step, index) => {
          const done = states[index]
          const current = index === progress.current && !done
          return (
            <button
              key={step.label}
              type="button"
              onClick={() => jumpTo(step.target)}
              className="group/step min-w-0 cursor-pointer text-left"
              aria-current={current ? 'step' : undefined}
            >
              <span
                className={`mb-1.5 block h-[3px] rounded-full transition-colors ${
                  done ? 'bg-tag-green-text' : current ? 'bg-tag-blue-text' : 'bg-border'
                }`}
              />
              <span
                className={`flex items-center gap-1.5 truncate text-[11px] transition-colors group-hover/step:text-ink ${
                  done ? 'text-ink' : current ? 'font-medium text-tag-blue-text' : 'text-muted'
                }`}
              >
                {done ? <Check className="size-3.5" /> : <Circle className="size-3.5" />}
                {step.label}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function TaskDetailBugSections({
  task,
  onFieldChange,
  canEdit,
  collaboration,
}: {
  task: TaskInfo
  onFieldChange: (key: string, value: unknown) => void
  canEdit: boolean
  collaboration?: TaskDetailCollaboration
}) {
  const verified = task.status === 'DONE'
  return (
    <>
      <RepairPath task={task} />
      <DetailSection id="bug-steps" number="01" title="Steps to reproduce">
        <div
          className="task-detail-editor"
          {...editorFocusProps(collaboration, 'stepsToReproduce')}
        >
          <DocumentRichEditor
            content={task.stepsToReproduce || ''}
            onChange={(html) => onFieldChange('stepsToReproduce', html)}
            minHeight="110px"
            placeholder="Describe how to reproduce the bug..."
            editable={canEdit}
            collaboration={editorCollaboration(collaboration, 'stepsToReproduce')}
          />
        </div>
      </DetailSection>
      <DetailSection id="bug-proof" number="02" title="Proof it happens">
        <EvidenceLinkField
          label="Reproduction evidence"
          value={task.reproduceEvidenceUrl}
          onChange={(url) => onFieldChange('reproduceEvidenceUrl', url)}
          placeholder="Paste reproduce evidence URL..."
          canEdit={canEdit}
        />
      </DetailSection>
      <DetailSection id="bug-root-cause" number="03" title="Root cause">
        <div className="task-detail-editor" {...editorFocusProps(collaboration, 'rootCause')}>
          <DocumentRichEditor
            content={task.rootCause || ''}
            onChange={(html) => onFieldChange('rootCause', html)}
            minHeight="88px"
            placeholder="Document the root cause..."
            editable={canEdit}
            collaboration={editorCollaboration(collaboration, 'rootCause')}
          />
        </div>
      </DetailSection>
      <DetailSection id="bug-fix" number="04" title="The fix">
        <div className="task-detail-editor" {...editorFocusProps(collaboration, 'howItIsFixed')}>
          <DocumentRichEditor
            content={task.howItIsFixed || ''}
            onChange={(html) => onFieldChange('howItIsFixed', html)}
            minHeight="88px"
            placeholder="Explain the fix in one or two clear lines..."
            editable={canEdit}
            collaboration={editorCollaboration(collaboration, 'howItIsFixed')}
          />
        </div>
        <div className="mt-3">
          <EvidenceLinkField
            label="Fixed evidence"
            value={task.fixedEvidenceUrl}
            onChange={(url) => onFieldChange('fixedEvidenceUrl', url)}
            placeholder="Paste fixed evidence URL..."
            canEdit={canEdit}
          />
        </div>
      </DetailSection>
      <DetailSection
        id="bug-verification"
        number="05"
        title="Verification"
        badge={
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
              verified ? 'bg-tag-green text-tag-green-text' : 'bg-tag-amber text-tag-amber-text'
            }`}
          >
            {verified ? 'Signed off' : 'Ready for QA'}
          </span>
        }
      >
        <div
          className={`flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center ${
            verified ? 'border-tag-green-text/25 bg-tag-green/60' : 'border-border bg-surface/70'
          }`}
        >
          <ShieldCheck className="size-5 shrink-0 text-tag-green-text" />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium text-ink">
              {verified ? 'Verified and closed' : 'Not verified yet'}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {verified
                ? 'This bug is complete and included in the activity record.'
                : 'Confirm the original steps no longer reproduce before closing the bug.'}
            </p>
          </div>
          {!verified && canEdit ? (
            <button
              data-manage="tasks"
              type="button"
              onClick={() => onFieldChange('status', 'DONE')}
              className="h-8 rounded-lg bg-tag-green-text px-3.5 text-xs font-medium text-white transition-opacity hover:opacity-90"
            >
              Mark verified
            </button>
          ) : null}
        </div>
      </DetailSection>
      <DetailSection
        key={`${task.id}-files`}
        title="Files"
        emptyAction={
          (task.attachments?.length ?? 0) === 0
            ? { label: 'Attach file', icon: Paperclip }
            : undefined
        }
        canReveal={canEdit}
      >
        <FilesTab task={task} canEdit={canEdit} showHeading={false} />
      </DetailSection>
    </>
  )
}
