import { useSearchParams } from 'react-router'
import { TeamsConnectionCard } from '@/features/microsoft-teams/teams-connection-card'
import { useAuthStore } from '@/shared/lib/auth'
import { useIsMobile } from '@/shared/hooks/use-is-mobile'
import { useOauthReturnToasts } from './hooks/use-oauth-return-toasts'
import { useUserProfile } from './hooks/use-profile'
import { ProfileCard } from './components/profile-card'
import { EditProfileForm } from './components/edit-profile-form'
import { SecuritySection } from './components/security-section'
import { PatSection } from './components/pat-section'
import { SettingsNav } from './components/settings-nav'
import { CompanyRulesSection } from './components/company-rules/company-rules-section'
import { visibleSections } from './sections'
import { FileExtractionSettings } from '@/features/file-intelligence/components/file-extraction-settings'
import { GitHubSettingsCard } from '@/features/github-integration/github-settings-card'

export function Settings() {
  const user = useAuthStore((s) => s.user)
  const isMobile = useIsMobile()
  const [searchParams, setSearchParams] = useSearchParams()

  useOauthReturnToasts()

  const { data, isLoading } = useUserProfile(user?.id)

  const profile = data?.data?.data

  const sections = visibleSections(user?.role, isMobile)
  const requested = searchParams.get('section')
  const active = sections.find((s) => s.id === requested)?.id ?? 'profile'

  function select(id: string) {
    const next = new URLSearchParams(searchParams)
    if (id === 'profile') next.delete('section')
    else next.set('section', id)
    setSearchParams(next, { replace: true })
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin h-8 w-8 border-2 border-accent border-t-transparent rounded-full" />
      </div>
    )
  }

  return (
    <div>
      <h1
        className="text-2xl text-ink mb-6"
        style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
      >
        Settings
      </h1>

      <div className={isMobile ? '' : 'flex items-start gap-8'}>
        <SettingsNav sections={sections} active={active} isMobile={isMobile} onSelect={select} />
        <div className="min-w-0 max-w-5xl flex-1 space-y-6">
          {active === 'profile' && (
            <>
              <ProfileCard profile={profile} />
              {!isMobile && <EditProfileForm profile={profile} />}
            </>
          )}
          {active === 'security' && !isMobile && <SecuritySection />}
          {active === 'tokens' && <PatSection />}
          {active === 'rules' && <CompanyRulesSection />}
          {active === 'integrations' && (
            <>
              {user?.role !== 'CLIENT' && <TeamsConnectionCard />}
              {(user?.role === 'OWNER' || user?.role === 'BUILDER') && <GitHubSettingsCard />}
            </>
          )}
          {active === 'extraction' && user?.role === 'OWNER' && <FileExtractionSettings />}
        </div>
      </div>
    </div>
  )
}
