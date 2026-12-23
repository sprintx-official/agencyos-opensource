# OAuth Consent

Consent screen at `/oauth/consent?ar=<token>` for MCP clients using AgencyOS OAuth.

- `index.tsx` — redirects to login when signed out, shows the requested scopes, posts approve or deny
- `api.ts` — loads the authorization request and submits the decision
