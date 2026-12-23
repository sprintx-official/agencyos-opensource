import { TeamTab } from './components/team-tab'

export function TeamManagement() {
  return (
    <div className="space-y-7">
      <div>
        <h1
          className="text-2xl md:text-3xl text-ink leading-tight"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Workspace
        </h1>
        <p className="text-sm text-muted mt-1">Manage your team and roles.</p>
      </div>

      <TeamTab />
    </div>
  )
}
