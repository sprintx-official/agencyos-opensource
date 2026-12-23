# GitHub project repository context runbook

## Create the GitHub App

Create one organization-owned GitHub App with:

- Repository permissions: Metadata read, Contents read, Pull requests read, Issues read.
- User authorization callback:
  - Development: `http://localhost:4000/api/v1/github/connection/callback`
  - Production: `https://api.example.com/api/v1/github/connection/callback`
- Setup URL:
  - Development: `http://localhost:4000/api/v1/github/connection/install/callback`
  - Production: `https://api.example.com/api/v1/github/connection/install/callback`
- Keep **Request user authorization (OAuth) during installation** disabled. AgencyOS authorizes
  first, then uses the Setup URL to finish the guided installation flow.
- Webhook:
  - Development: expose `http://localhost:4000/api/v1/webhooks/github` through the approved
    development tunnel.
  - Production: `https://api.example.com/api/v1/webhooks/github`
- Subscribe to installation, installation-repositories, and push events.
- Installation scope: selected repositories is preferred. Organization approval may be required.

Generate a private key, base64-encode the complete PEM, and set the documented `GITHUB_*`
variables. Use a separate random value of at least 32 bytes for `GITHUB_TOKEN_STORE_KEY` and a
separate webhook secret. Set `GITHUB_APP_SLUG` to the slug from the app's public link, such as
`agencyos-development`. Set `GITHUB_INTEGRATION_ENABLED=true` only after all values are present.

Run the GitHub repository activity migration before deploying the API. Push times are available
only for webhook events received after this deployment. Until then, Ustaad and Ghazi report the
latest commit committer time and label it as commit time.

## Validate a private repository

1. Sign in as an AgencyOS owner or builder and connect GitHub in Settings.
2. Install or approve the GitHub App on the organization and select a private repository.
3. Open an accessible project, add the repository, and select its configured branch.
4. Use Test access. Confirm the row becomes Active and records the observed commit SHA.
5. Ask Ustaad with that project attached, or mention Ghazi in its project chat, using a code
   question and a named non-default branch.
6. Confirm the answer cites repository, ref, SHA, path, and lines without exposing raw source.
7. Check `github_repository_access_audits` for the actor, agent, ref, SHA, timing, and outcome.

A project member does not need their own GitHub membership after the mapping exists. Runtime
authorization comes from the project mapping and the active GitHub App installation.

## Revoke and recover

Remove the repository from the App installation or suspend/delete the installation. The signed
webhook must change affected mappings to `ACCESS_LOST`. Agents should report unavailable context
and continue ordinary AgencyOS answers without claiming they inspected code.

Restore the repository to the installation, then have an authorized owner or assigned builder use
Test access. Added-repository webhooks deliberately do not reactivate mappings automatically.

Disconnecting an AgencyOS user's personal GitHub identity does not remove project mappings.
Deleting or suspending the GitHub App installation does invalidate runtime access.

## Troubleshooting

- `FEATURE_DISABLED`: enable the flag only after every required GitHub variable is configured.
- `GITHUB_NOT_CONNECTED`: reconnect the acting owner/builder for discovery or linking.
- `GITHUB_ACCESS_LOST`: verify App installation approval and repository selection, then Test access.
- `BRANCH_NOT_FOUND`: select an existing branch; branch names with `/` are supported.
- `GITHUB_RATE_LIMITED`: wait for the GitHub request window to reset.
- `SNAPSHOT_TOO_LARGE`: narrow the repository or raise bounded limits after capacity review.
- `SNAPSHOT_TIMEOUT`: check GitHub connectivity and the configured timeout.
- `UNSAFE_ARCHIVE` or `CORRUPT_ARCHIVE`: do not bypass extraction checks.

The snapshot lives under the runtime temporary `agencyos-ustaad-*` directory only during a turn.
After success and forced failures, confirm no completed turn directory remains. Never repair this
by persisting archives or source outside the temporary workspace.
