import { Link } from 'react-router'

interface StatCardProps {
  title: string
  value: string | number
  subtitle?: React.ReactNode
  href?: string
  colorClass?: string
}

export function StatCard({ title, value, subtitle, href, colorClass }: StatCardProps) {
  const inner = (
    <>
      <p className="text-[11px] text-muted uppercase tracking-wider font-medium">{title}</p>
      <p className={`text-2xl font-semibold mt-1 ${colorClass ?? 'text-ink'}`}>{value}</p>
      {subtitle && <div className="mt-1 text-xs text-muted">{subtitle}</div>}
    </>
  )

  if (href) {
    return (
      <Link
        to={href}
        className="block bg-white border border-border rounded-xl p-5 hover:border-ink/20 transition-colors"
      >
        {inner}
      </Link>
    )
  }

  return <div className="bg-white border border-border rounded-xl p-5">{inner}</div>
}
