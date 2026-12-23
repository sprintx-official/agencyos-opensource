import { useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { api } from '@/shared/lib/api'

export function MarkdownPreviewSurface({ fileId, url }: { fileId: string; url?: string }) {
  const [content, setContent] = useState<string | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let active = true
    const loadMarkdown = url
      ? fetch(url).then((response) => {
          if (!response.ok) throw new Error('Could not load Markdown')
          return response.text()
        })
      : api
          .get<string>(`/files/${fileId}/content`, { responseType: 'text' })
          .then((response) => response.data)
    void loadMarkdown
      .then((content) => {
        if (active) setContent(content)
      })
      .catch(() => {
        if (active) setError(true)
      })
    return () => {
      active = false
    }
  }, [fileId, url])

  return (
    <div className="h-full w-full overflow-y-auto">
      <article className="mx-auto min-h-full w-full max-w-6xl bg-white px-6 py-8 text-sm leading-7 text-ink sm:px-10 sm:py-12">
        {error ? (
          <p className="text-muted">Could not load this Markdown file.</p>
        ) : content === null ? (
          <p className="text-muted">Loading document…</p>
        ) : (
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              h1: ({ children }) => (
                <h1 className="mb-5 text-3xl font-semibold leading-tight">{children}</h1>
              ),
              h2: ({ children }) => (
                <h2 className="mb-4 mt-10 text-2xl font-semibold leading-tight">{children}</h2>
              ),
              h3: ({ children }) => (
                <h3 className="mb-3 mt-8 text-xl font-semibold leading-tight">{children}</h3>
              ),
              p: ({ children }) => <p className="mb-5 last:mb-0">{children}</p>,
              a: ({ children, href }) => (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 underline underline-offset-2"
                >
                  {children}
                </a>
              ),
              ul: ({ children }) => <ul className="mb-5 list-disc space-y-1 pl-6">{children}</ul>,
              ol: ({ children }) => (
                <ol className="mb-5 list-decimal space-y-1 pl-6">{children}</ol>
              ),
              li: ({ children }) => <li>{children}</li>,
              code: ({ children, className }) => (
                <code
                  className={`${className ?? ''} rounded bg-surface px-1 py-0.5 font-mono text-[0.85em]`}
                >
                  {children}
                </code>
              ),
              pre: ({ children }) => (
                <pre className="mb-5 overflow-x-auto rounded-lg bg-surface p-4">{children}</pre>
              ),
              blockquote: ({ children }) => (
                <blockquote className="mb-5 border-l-4 border-border pl-4 text-muted">
                  {children}
                </blockquote>
              ),
              hr: () => <hr className="my-8 border-border" />,
              table: ({ children }) => (
                <div className="mb-5 overflow-x-auto">
                  <table className="w-full border-collapse">{children}</table>
                </div>
              ),
              th: ({ children }) => (
                <th className="border border-border bg-surface px-3 py-2 text-left font-semibold">
                  {children}
                </th>
              ),
              td: ({ children }) => (
                <td className="border border-border px-3 py-2 align-top">{children}</td>
              ),
            }}
          >
            {content}
          </ReactMarkdown>
        )}
      </article>
    </div>
  )
}
