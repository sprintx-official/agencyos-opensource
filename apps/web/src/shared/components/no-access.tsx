import { Link } from 'react-router'
import { useAuthStore } from '../lib/auth'

export function NoAccess() {
  const modules = useAuthStore((s) => s.user?.accessRole?.modules)
  // A role with no modules has no home page to go to.
  const hasHome = !modules || Object.keys(modules).length > 0
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <h1
        className="text-2xl md:text-3xl text-ink leading-tight"
        style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
      >
        No access
      </h1>
      <p className="text-sm text-muted mt-2 max-w-sm">
        Your role does not include this page. Ask an owner if you need it.
      </p>
      {hasHome && (
        <Link
          to="/"
          className="mt-5 bg-accent text-surface text-sm font-medium px-4 py-2 rounded-md hover:bg-accent/90 transition-colors"
        >
          Go to your home page
        </Link>
      )}
    </div>
  )
}
