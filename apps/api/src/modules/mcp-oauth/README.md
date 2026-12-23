# MCP OAuth

OAuth 2.1 authorization server (PKCE, dynamic client registration) so MCP clients such as Claude and ChatGPT can connect to the BD MCP endpoint.

## Routes

- Root, via the MCP SDK `mcpAuthRouter` (`oauth.router.ts`): `/register`, `/authorize`, `/token`, `/revoke`, `/.well-known/oauth-*`. Open CORS.
- `GET /api/v1/oauth/consent/details?ar=` and `POST /api/v1/oauth/consent/decision` (`oauth.consent.router.ts`) — used by the web consent page; authenticated team members only.

## Flow

`/authorize` signs the pending request into a short-lived JWT (`ar`) and redirects to `${FRONTEND_URL}/oauth/consent`. The user approves there; `consentDecision` mints a 10-minute single-use code bound to the user. Tokens: 1-hour access, 30-day single-use refresh with replay detection that revokes the whole chain.

## Notes

- One scope is supported: `bd:read`.
- `revokeOAuthTokensForUser` runs on user deactivation.
- Env: `OAUTH_ISSUER` (required in production), `FRONTEND_URL`, `JWT_SECRET`.
