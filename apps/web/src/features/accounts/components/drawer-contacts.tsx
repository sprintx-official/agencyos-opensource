const HANDLE_PREFIX: Record<string, string> = {
  UPWORK: 'up',
  FIVERR: 'fi',
  LINKEDIN: 'in',
  SLACK: 'sl',
}

const HANDLE_STYLE: Record<string, string> = {
  UPWORK: 'bg-green-50 text-green-700 border-green-200',
  FIVERR: 'bg-purple-50 text-purple-700 border-purple-200',
  LINKEDIN: 'bg-blue-50 text-blue-700 border-blue-200',
}

interface PlatformHandle {
  platform: string
  handle: string
}

interface Contact {
  id: string
  name: string
  email: string | null
  phone: string | null
  role: string | null
  isPrimary: boolean
  platformHandles?: PlatformHandle[]
}

export function DrawerContacts({ contacts }: { contacts: Contact[] }) {
  return (
    <div className="px-5 py-4">
      <div className="flex items-center justify-between mb-2">
        <p className="text-[10px] text-muted uppercase tracking-wider font-medium">Contacts</p>
      </div>
      {contacts.length === 0 && <p className="text-[12px] text-muted">No contacts yet</p>}
      {contacts.map((c) => (
        <div key={c.id} className="border border-border rounded-lg p-2 mb-1.5">
          <div className="flex items-center gap-1.5 mb-1">
            <span className="text-[12px] font-medium">{c.name}</span>
            {c.isPrimary && (
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">
                Primary
              </span>
            )}
            {c.role && (
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">
                {c.role}
              </span>
            )}
          </div>
          {(c.email || c.phone) && (
            <div className="flex gap-2 text-[11px] text-muted flex-wrap">
              {c.email && <span>✉ {c.email}</span>}
              {c.phone && <span>📱 {c.phone}</span>}
            </div>
          )}
          {c.platformHandles && c.platformHandles.length > 0 && (
            <div className="flex gap-1.5 mt-1.5 flex-wrap">
              {c.platformHandles.map((h) => {
                const style = HANDLE_STYLE[h.platform] || 'bg-gray-50 text-gray-600 border-gray-200'
                const prefix = (HANDLE_PREFIX[h.platform] || h.platform.slice(0, 2)).toLowerCase()
                return (
                  <span
                    key={`${h.platform}-${h.handle}`}
                    className={`text-[10px] px-2 py-0.5 rounded border ${style}`}
                  >
                    {prefix}/{h.handle}
                  </span>
                )
              })}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
