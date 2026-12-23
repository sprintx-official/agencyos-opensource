import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { ChatUser } from '@/shared/lib/chat-store'
import { chatUserName } from './chat-user-name'
import { MentionChip } from './mention-chip'

interface MessageMarkdownProps {
  content: string
  isEdited?: boolean
  mentions?: { userIds: string[]; everyone: boolean; here: boolean }
  members?: Array<{ user: ChatUser; isOnline: boolean }>
}

const LEGACY_TASK_HREF =
  /^\/tasks\?taskId=([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i

function normalizeHref(href: string | undefined) {
  const task = href?.match(LEGACY_TASK_HREF)
  return task ? `/tasks/${task[1]}` : href
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function preprocess(
  content: string,
  mentions: MessageMarkdownProps['mentions'],
  members: MessageMarkdownProps['members'],
): string {
  let result = content

  result = result.replace(/\[(doc|file|blocker|task): [^\]\n]+\]/g, '**$&**')

  if (mentions?.everyone) {
    result = result.replace(/@everyone\b/g, '**@everyone**')
  }

  if (mentions?.here) {
    result = result.replace(/@here\b/g, '**@here**')
  }

  if (members && mentions?.userIds?.length) {
    const mentionedIds = new Set(mentions.userIds)
    const mentionedUsers = members
      .map(({ user }) => ({ user, fullName: chatUserName(user) }))
      .filter(({ user, fullName }) => mentionedIds.has(user.id) && fullName)
      .sort((a, b) => b.fullName.length - a.fullName.length)

    if (mentionedUsers.length) {
      const names = mentionedUsers.map(({ fullName }) => escapeRegex(fullName)).join('|')
      const pattern = new RegExp(`@(?:${names})(?=\\s|$|[^a-zA-Z])`, 'g')
      result = result.replace(pattern, (mention) => `**${mention}**`)
    }
  }

  return result
}

export function MessageMarkdown({ content, isEdited, mentions, members }: MessageMarkdownProps) {
  const hasStructuredBlocks = /(^|\n)(#{1,6}\s|[-+*]\s|\d+\.\s|>\s?|```|\|.+\|)/m.test(content)
  const hasMarkdownLineBreaks = / {2,}\n/.test(content)
  const membersByMention = new Map<string, ChatUser>()
  if (members && mentions?.userIds?.length) {
    const mentionedIds = new Set(mentions.userIds)
    for (const m of members) {
      if (!mentionedIds.has(m.user.id)) continue
      const fullName = chatUserName(m.user)
      if (fullName) membersByMention.set(`@${fullName}`, m.user)
    }
  }

  return (
    <div
      className={`max-w-[80ch] break-words text-[14px] leading-[1.55] text-ink ${hasStructuredBlocks || hasMarkdownLineBreaks ? '' : 'whitespace-pre-wrap'}`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
          h1: ({ children }) => (
            <h1 className="mb-2 mt-4 text-lg font-semibold leading-snug first:mt-0">{children}</h1>
          ),
          h2: ({ children }) => (
            <h2 className="mb-1.5 mt-4 text-base font-semibold leading-snug first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mb-1 mt-3 text-[14px] font-semibold leading-snug first:mt-0">
              {children}
            </h3>
          ),
          strong: ({ children }) => {
            const text = String(children)
            if (text.startsWith('@')) {
              if (mentions?.everyone && text === '@everyone') {
                return (
                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-medium">
                    @everyone
                  </span>
                )
              }
              if (mentions?.here && text === '@here') {
                return (
                  <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-900 font-medium">
                    @here
                  </span>
                )
              }
              const matchUser = membersByMention.get(text)
              if (matchUser) {
                return <MentionChip user={matchUser} />
              }
              return (
                <span className="bg-blue-100 text-blue-700 rounded px-1 font-medium">{text}</span>
              )
            }
            if (text.startsWith('[doc:') || text.startsWith('[file:')) {
              const inner = text.replace(/^\[(?:doc|file):\s*/, '').replace(/\]$/, '')
              return (
                <span className="bg-blue-50 text-blue-700 rounded px-1 font-medium">{inner}</span>
              )
            }
            if (text.startsWith('[blocker:')) {
              const inner = text.replace(/^\[blocker:\s*/, '').replace(/\]$/, '')
              return (
                <span className="bg-red-100 text-red-700 rounded px-1 font-medium">{inner}</span>
              )
            }
            if (text.startsWith('[task:')) {
              const inner = text.replace(/^\[task:\s*/, '').replace(/\]$/, '')
              return (
                <span className="bg-emerald-100 text-emerald-700 rounded px-1 font-medium">
                  {inner}
                </span>
              )
            }
            return <strong className="font-semibold">{children}</strong>
          },
          em: ({ children }) => <em>{children}</em>,
          del: ({ children }) => <del className="text-muted">{children}</del>,
          code: ({ children, className }) => {
            return (
              <code
                className={`${className ? `${className} ` : ''}bg-surface/80 rounded border border-border px-1 py-0.5 font-mono text-[12px]`}
              >
                {children}
              </code>
            )
          },
          pre: ({ children }) => (
            <pre className="my-2 overflow-x-auto rounded-lg border border-border bg-surface px-3 py-2 text-[12px] leading-relaxed [&>code]:border-0 [&>code]:bg-transparent [&>code]:p-0">
              {children}
            </pre>
          ),
          blockquote: ({ children }) => (
            <blockquote className="my-2 border-l-2 border-border pl-3 text-muted">
              {children}
            </blockquote>
          ),
          ul: ({ children }) => (
            <ul className="my-2 list-disc space-y-1 pl-5 marker:text-muted [&_ul]:my-1 [&_ul]:list-[circle]">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="my-2 list-decimal space-y-1 pl-5 marker:text-muted [&_ol]:my-1">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="pl-0.5 [&>p]:mb-0">{children}</li>,
          a: ({ href, children }) => (
            <a
              href={normalizeHref(href)}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-blue-600 underline decoration-blue-600/30 underline-offset-2 hover:decoration-blue-600"
            >
              {children}
            </a>
          ),
          hr: () => <hr className="my-3 border-border" />,
          table: ({ children }) => (
            <div className="my-3 overflow-x-auto rounded-lg border border-border">
              <table className="min-w-full border-collapse text-left text-[13px]">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-border bg-surface px-2.5 py-1.5 font-semibold">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-border px-2.5 py-1.5 last:border-b-0">{children}</td>
          ),
        }}
      >
        {preprocess(content, mentions, members)}
      </ReactMarkdown>
      {isEdited && <span className="text-[10px] text-muted/60 ml-1.5">(edited)</span>}
    </div>
  )
}
