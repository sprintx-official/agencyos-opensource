# Auth

Authentication feature with login, password reset, and team invitation acceptance flows.

## Routes

- `/login` — User login form
- `/forgot-password` — Password recovery flow
- `/reset-password` — Reset password with token
- `/accept-invite` — Accept team invitation

## Key Components

- Login, ForgotPassword, ResetPassword, AcceptInvite — Auth page components

## Notes

- Manages user session state via `useAuthStore`
- Handles invite tokens for new team members
- No component folder; auth pages are at root level
