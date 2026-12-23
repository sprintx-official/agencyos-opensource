# Auth

Login, session refresh and password flows. Mounted at `/api/v1/auth`.

## Routes

- `POST /login` — email + password; sets the `refreshToken` cookie and returns `{ accessToken, user }`.
- `POST /refresh` — rotates the refresh token; the used token is recorded in `RevokedRefreshToken` and cannot be replayed.
- `POST /logout` — authenticated; revokes the refresh token, clears the cookie, optionally deletes the push subscription named in `endpointOrToken`.
- `POST /forgot-password` — always answers success; emails a 1-hour single-use reset link when the email exists.
- `POST /reset-password` — `{ token, newPassword }`.
- `POST /setup-password` — accepts a user invite (`inviteToken`), creates the user; CLIENT invites also create project memberships.
- `POST /change-password` — authenticated; requires the current password.

## Notes

- Refresh token transport: httpOnly `SameSite=Strict` cookie by default.
- Rate limits (`shared/lib/rate-limit.ts`): login per IP and per email, refresh per IP, password reset/setup per IP and per email.
- Login runs a dummy bcrypt compare for unknown emails so timing does not reveal accounts. INACTIVE and soft-deleted users cannot log in or refresh.
- Logic lives in `auth.service.ts`; failures are thrown as `HttpError` and rendered by the global error handler.
