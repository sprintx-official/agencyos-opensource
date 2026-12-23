import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

// No @tailwindcss/typography plugin, so style per element instead of `prose`
const COMPONENTS: Parameters<typeof ReactMarkdown>[0]['components'] = {
  h1: ({ children }) => (
    <h1 className="text-xl font-semibold text-ink mt-6 mb-3 first:mt-0">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="text-lg font-semibold text-ink mt-5 mb-2 first:mt-0">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="text-base font-semibold text-ink mt-4 mb-2 first:mt-0">{children}</h3>
  ),
  h4: ({ children }) => (
    <h4 className="text-sm font-semibold text-ink mt-3 mb-1.5 first:mt-0">{children}</h4>
  ),
  p: ({ children }) => (
    <p className="text-sm text-ink leading-relaxed mb-3 last:mb-0">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="list-disc pl-5 text-sm text-ink space-y-1 mb-3">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal pl-5 text-sm text-ink space-y-1 mb-3">{children}</ol>
  ),
  li: ({ children }) => <li>{children}</li>,
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-accent hover:underline"
    >
      {children}
    </a>
  ),
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-border pl-3 my-3 text-muted italic">
      {children}
    </blockquote>
  ),
  code: ({ children, className }) => {
    const isBlock = className?.includes('language-')
    if (isBlock) {
      return (
        <pre className="bg-surface border border-border rounded-md px-3 py-2 my-3 overflow-x-auto text-xs font-mono">
          <code>{children}</code>
        </pre>
      )
    }
    return (
      <code className="bg-surface text-xs px-1 py-0.5 rounded border border-border font-mono">
        {children}
      </code>
    )
  },
  pre: ({ children }) => <>{children}</>,
  table: ({ children }) => (
    <div className="overflow-x-auto my-3">
      <table className="text-sm border-collapse border border-border">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border border-border bg-surface px-2 py-1 text-left font-semibold">
      {children}
    </th>
  ),
  td: ({ children }) => <td className="border border-border px-2 py-1">{children}</td>,
  hr: () => <hr className="my-4 border-border" />,
  img: ({ src, alt }) => (
    <img src={src} alt={alt ?? ''} className="max-w-full rounded border border-border my-3" />
  ),
}

export function ExtractionMarkdown({ source }: { source: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={COMPONENTS}>
      {source}
    </ReactMarkdown>
  )
}
