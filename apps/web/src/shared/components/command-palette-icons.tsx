interface ResultItemIcon {
  icon: 'nav' | 'plus' | 'upload' | 'account' | 'project'
  className: string
}

export function IconBox({ icon, className }: ResultItemIcon) {
  return (
    <div
      className={`w-8 h-8 rounded-lg ${className} flex items-center justify-center flex-shrink-0`}
    >
      {icon === 'plus' && (
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
      )}
      {icon === 'upload' && (
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12" />
        </svg>
      )}
      {icon === 'nav' && (
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="M9 5l7 7-7 7" />
        </svg>
      )}
      {icon === 'account' && (
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 3a4 4 0 100 8 4 4 0 000-8z" />
        </svg>
      )}
      {icon === 'project' && (
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
        </svg>
      )}
    </div>
  )
}

export function iconBgColor(icon: 'nav' | 'plus' | 'upload' | 'account' | 'project'): string {
  switch (icon) {
    case 'plus':
      return 'bg-emerald-50 text-emerald-600'
    case 'upload':
      return 'bg-blue-50 text-blue-600'
    case 'nav':
      return 'bg-stone-100 text-stone-500'
    case 'account':
      return 'bg-violet-50 text-violet-600'
    case 'project':
      return 'bg-amber-50 text-amber-600'
  }
}
