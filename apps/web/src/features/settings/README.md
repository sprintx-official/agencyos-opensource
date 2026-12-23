# Settings

Per-user settings page plus owner-level integration cards.

## Routes

- `/settings` — all users

## Structure

- `index.tsx` — page composer with a left sub-nav driven by `?section=` (profile, security, tokens, integrations, extraction, rules; see `sections.ts` for role gates); `useOauthReturnToasts` shows toasts for `?teams=`, `?github=` and `?upwork=` return params
- `hooks/use-profile.ts` — profile, avatar, password and Upwork connect mutations; `hooks/use-pats.ts` — personal access tokens
- `components/` — `profile-card`, `edit-profile-form`, `security-section`, `pat-section` (+ list, create dialog, activity drawer)

## Cards by role

- Everyone: profile, personal information, personal access tokens (security section and edit form hidden on mobile)
- Non-clients: Microsoft Teams connection
- OWNER and BUILDER: GitHub
- OWNER and HR: company rules (`components/company-rules/`, `hooks/use-policy-admin.ts`)
- OWNER: file extraction (`features/file-intelligence`)
