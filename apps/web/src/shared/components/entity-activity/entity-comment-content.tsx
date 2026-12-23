import { FileAttachment } from '@/features/projects/components/project-chat/file-attachment'
import { MessageMarkdown } from '@/features/projects/components/project-chat/message-markdown'
import { ReferenceCard } from '@/features/projects/components/project-chat/reference-card'
import type { EntityComment } from './entity-comment-types'

export function EntityCommentContent({ comment }: { comment: EntityComment }) {
  const members = (comment.mentionedUsers ?? []).map((user) => ({ user, isOnline: false }))
  return (
    <div data-testid="task-comment-body" className="text-[13px] leading-[1.55]">
      {comment.content ? (
        <MessageMarkdown content={comment.content} mentions={comment.mentions} members={members} />
      ) : null}
      {(comment.attachments?.length ?? 0) > 0 ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {comment.attachments?.map((attachment) => (
            <FileAttachment key={attachment.fileId} file={attachment} />
          ))}
        </div>
      ) : null}
      {(comment.references?.length ?? 0) > 0 ? (
        <div className="mt-1 space-y-1">
          {comment.references?.map((reference, index) => (
            <ReferenceCard
              key={`${reference.type}-${reference.id}-${index}`}
              reference={reference}
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}
