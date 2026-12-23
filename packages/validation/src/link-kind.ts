// Shared link-kind auto-detection. Used by both the web quick-add flow (to
// pre-classify pasted URLs before PATCH) and the API (available for future
// server-side normalization). Kept in validation so the two consumers can't
// drift out of sync.

export type DetectedLinkKind = 'linkedin' | 'website' | 'twitter' | 'portfolio' | 'email'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function detectLinkKind(raw: string): DetectedLinkKind {
  const trimmed = raw.trim()
  if (trimmed.startsWith('mailto:') || EMAIL_RE.test(trimmed)) return 'email'

  // Normalize for host parsing — prepend protocol if missing.
  const withProtocol = /^https?:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`
  let host: string
  try {
    host = new URL(withProtocol).host.toLowerCase()
  } catch {
    return 'website'
  }
  if (host.includes('linkedin.com')) return 'linkedin'
  if (host.includes('twitter.com') || host.includes('x.com')) return 'twitter'
  if (host.includes('github.com')) return 'portfolio'
  return 'website'
}
