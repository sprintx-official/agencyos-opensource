import { FileText, History, ListChecks, Maximize2, Minimize2, Paperclip, Video } from 'lucide-react'
import { CompletionChecklist } from './completion-checklist'
import { CollapsibleTaskEditor } from './collapsible-task-editor'
import { EvidenceLinkField } from './evidence-link-field'
import { FilesTab } from './files-tab'
import { TaskDetailSection as DetailSection } from './task-detail-section'
import { TaskDetailBugSections } from './task-detail-bug-sections'
import type { TaskInfo } from '../types'
import {
  editorCollaboration,
  editorFocusProps,
  type TaskDetailCollaboration,
} from '../collaboration/task-detail-collaboration'
import { DocumentRichEditor } from '@/features/docs/editor'

interface TaskDetailContentProps {
  task: TaskInfo
  onFieldChange: (key: string, value: unknown) => void
  canEdit?: boolean
  focusedEditor?: TaskEditorFocus
  onFocusedEditorChange?: (editor: TaskEditorFocus) => void
  collaboration?: TaskDetailCollaboration
  onDescriptionHistory?: () => void
}

export type TaskEditorFocus = 'description' | 'releaseNotes' | null

interface TaskSectionsProps {
  task: TaskInfo
  onFieldChange: (key: string, value: unknown) => void
  canEdit: boolean
  focusedEditor: TaskEditorFocus
  onFocusedEditorChange: (editor: TaskEditorFocus) => void
  collaboration?: TaskDetailCollaboration
  onDescriptionHistory?: () => void
}

function hasRichText(html: string | null | undefined): boolean {
  return Boolean(html && html.replace(/<[^>]*>/g, '').trim())
}

function EditorFocusButton({
  label,
  focused,
  onClick,
}: {
  label: string
  focused: boolean
  onClick: () => void
}) {
  const Icon = focused ? Minimize2 : Maximize2
  return (
    <button
      type="button"
      aria-label={`${focused ? 'Minimize' : 'Maximize'} ${label}`}
      onClick={onClick}
      className={`ml-auto inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted transition-all hover:bg-warm hover:text-ink focus-visible:opacity-100 ${
        focused ? '' : 'opacity-0 group-hover:opacity-100'
      }`}
    >
      <Icon className="size-3.5" />
    </button>
  )
}

function TaskSections({
  task,
  onFieldChange,
  canEdit,
  focusedEditor,
  onFocusedEditorChange,
  collaboration,
  onDescriptionHistory,
}: TaskSectionsProps) {
  const descriptionFocused = focusedEditor === 'description'
  const releaseNotesFocused = focusedEditor === 'releaseNotes'
  const collaborationLoading = collaboration?.status === 'connecting'
  const focusedMinHeight = 'calc(100vh - 104px)'

  return (
    <>
      {!focusedEditor || descriptionFocused ? (
        <>
          <DetailSection
            title="Description"
            focused={descriptionFocused}
            action={
              <div className="ml-auto flex items-center gap-0.5">
                {canEdit && onDescriptionHistory ? (
                  <button
                    type="button"
                    aria-label="View description history"
                    onClick={onDescriptionHistory}
                    className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted opacity-0 transition-all hover:bg-warm hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"
                  >
                    <History className="size-3.5" />
                  </button>
                ) : null}
                <EditorFocusButton
                  label="description"
                  focused={descriptionFocused}
                  onClick={() => onFocusedEditorChange(descriptionFocused ? null : 'description')}
                />
              </div>
            }
          >
            <CollapsibleTaskEditor
              content={task.description || ''}
              label="description"
              focused={descriptionFocused}
              collapsedHeight={170}
            >
              <div
                {...editorFocusProps(collaboration, 'description')}
                className={`task-detail-editor task-document-editor ${
                  descriptionFocused ? '[&_.ProseMirror]:min-h-[calc(100vh-104px)]' : ''
                }`}
              >
                <DocumentRichEditor
                  key={task.id}
                  content={task.description || ''}
                  onChange={(html) => onFieldChange('description', html)}
                  minHeight={descriptionFocused ? focusedMinHeight : '88px'}
                  placeholder="Describe the task, or type / for commands..."
                  contextMenuActions={
                    onDescriptionHistory
                      ? [
                          {
                            label: 'Description history',
                            icon: <History className="size-3" />,
                            onSelect: onDescriptionHistory,
                          },
                        ]
                      : undefined
                  }
                  editable={canEdit}
                  collaboration={editorCollaboration(collaboration, 'description')}
                  loading={collaborationLoading && hasRichText(task.description)}
                />
              </div>
            </CollapsibleTaskEditor>
          </DetailSection>
        </>
      ) : null}
      {!focusedEditor || releaseNotesFocused ? (
        <DetailSection
          key={`${task.id}-release-notes`}
          title="Release notes"
          focused={releaseNotesFocused}
          emptyAction={
            task.releaseNotes?.replace(/<[^>]*>/g, '').trim()
              ? undefined
              : { label: 'Add release notes', icon: FileText }
          }
          canReveal={canEdit}
          action={
            <EditorFocusButton
              label="release notes"
              focused={releaseNotesFocused}
              onClick={() => onFocusedEditorChange(releaseNotesFocused ? null : 'releaseNotes')}
            />
          }
        >
          <CollapsibleTaskEditor
            content={task.releaseNotes || ''}
            label="release notes"
            focused={releaseNotesFocused}
            collapsedHeight={150}
          >
            <div
              {...editorFocusProps(collaboration, 'releaseNotes')}
              className={`task-detail-editor task-document-editor ${
                releaseNotesFocused ? '[&_.ProseMirror]:min-h-[calc(100vh-104px)]' : ''
              }`}
            >
              <DocumentRichEditor
                key={task.id}
                content={task.releaseNotes || ''}
                onChange={(html) => onFieldChange('releaseNotes', html)}
                minHeight={releaseNotesFocused ? focusedMinHeight : '74px'}
                placeholder="Document what changed, or type / for commands..."
                editable={canEdit}
                collaboration={editorCollaboration(collaboration, 'releaseNotes')}
              />
            </div>
          </CollapsibleTaskEditor>
        </DetailSection>
      ) : null}
      {!focusedEditor ? (
        <DetailSection
          key={`${task.id}-demo-recording`}
          title="Demo recording"
          emptyAction={
            !task.demoRecordingUrl ? { label: 'Add demo recording', icon: Video } : undefined
          }
          canReveal={canEdit}
        >
          <EvidenceLinkField
            label="Demo recording"
            value={task.demoRecordingUrl}
            onChange={(url) => onFieldChange('demoRecordingUrl', url)}
            placeholder="Paste demo recording URL..."
            canEdit={canEdit}
            showLabel={false}
          />
        </DetailSection>
      ) : null}
      {!focusedEditor ? (
        <DetailSection
          key={`${task.id}-checklist`}
          title="Checklist"
          emptyAction={
            (task.checklistItems?.length ?? 0) === 0
              ? { label: 'Create checklist', icon: ListChecks }
              : undefined
          }
          canReveal={canEdit}
        >
          <CompletionChecklist
            taskId={task.id}
            items={task.checklistItems || []}
            canEdit={canEdit}
            showHeading={false}
          />
        </DetailSection>
      ) : null}
      {!focusedEditor ? (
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
      ) : null}
    </>
  )
}

export function TaskDetailContent({
  task,
  onFieldChange,
  canEdit = true,
  focusedEditor = null,
  onFocusedEditorChange = () => {},
  collaboration,
  onDescriptionHistory,
}: TaskDetailContentProps) {
  if (task.type === 'BUG') {
    return (
      <TaskDetailBugSections
        task={task}
        onFieldChange={onFieldChange}
        canEdit={canEdit}
        collaboration={collaboration}
      />
    )
  }

  return (
    <div
      data-editor-focus={focusedEditor ?? ''}
      className={focusedEditor ? 'h-full min-h-0' : undefined}
    >
      <TaskSections
        task={task}
        onFieldChange={onFieldChange}
        canEdit={canEdit}
        focusedEditor={focusedEditor}
        onFocusedEditorChange={onFocusedEditorChange}
        collaboration={collaboration}
        onDescriptionHistory={onDescriptionHistory}
      />
    </div>
  )
}
