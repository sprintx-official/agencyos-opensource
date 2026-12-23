# GitHub Integration

Per-user GitHub connection card in Settings (OWNER and BUILDER).

- `github-settings-card.tsx` — shows the connection and starts authorization
- `use-github-connection.ts` — connection query
- `github-connection-state.ts` — status label and action
- The OAuth return (`?github=connected|failed`) is handled by `features/settings`
