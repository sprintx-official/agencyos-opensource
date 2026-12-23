import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useIsMobile } from '@/shared/hooks/use-is-mobile'

export function MobileGuard({ children }: { children: React.ReactNode }) {
  const isMobile = useIsMobile()
  return isMobile ? <DesktopOnlyPlaceholder /> : <>{children}</>
}

function DesktopOnlyPlaceholder() {
  const navigate = useNavigate()

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      toast.success('URL copied — open it on your computer')
    } catch {
      toast.error('Could not copy URL')
    }
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-6 text-center">
      <div className="w-14 h-14 rounded-2xl bg-warm flex items-center justify-center mb-4">
        <svg
          className="w-7 h-7 text-muted"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          viewBox="0 0 24 24"
        >
          <rect x="3" y="4" width="18" height="13" rx="2" />
          <path d="M8 21h8M12 17v4" strokeLinecap="round" />
        </svg>
      </div>
      <h2 className="text-lg font-semibold text-ink mb-2">Better on desktop</h2>
      <p className="text-sm text-muted mb-6 max-w-sm">
        This view is dense — open AgencyOS on a larger screen to use it comfortably.
      </p>
      <div className="flex gap-2">
        <button
          onClick={copyUrl}
          className="px-4 py-2 text-sm font-medium bg-accent text-surface rounded-lg hover:bg-accent/90 transition-colors"
        >
          Copy URL
        </button>
        <button
          onClick={() => navigate('/')}
          className="px-4 py-2 text-sm font-medium bg-white text-ink border border-border rounded-lg hover:bg-warm transition-colors"
        >
          Go home
        </button>
      </div>
    </div>
  )
}
