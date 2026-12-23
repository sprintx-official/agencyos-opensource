# GitHub project repository context

AgencyOS uses a read-only GitHub App. An owner or builder authorizes their GitHub identity to
discover repositories, then maps one or more repositories to a project. The project owns the
mapping; the person who linked it does not remain a runtime dependency.

## Access model

- `OWNER` can connect an identity and configure repositories on any project.
- `BUILDER` can connect an identity and configure only projects where they have a
  `ProjectMember` row.
- Other internal roles can view mapped repository metadata when their existing project access
  allows it.
- `CLIENT` receives no repository metadata, branches, health, or controls.
- Ghazi keeps its trigger-user permissions.

Personal user tokens are used only for discovery and linking. Runtime source access uses a
short-lived installation token restricted to one mapped repository. Tokens are encrypted at
rest, never returned by routes or MCP tools, never passed to the model, and never logged.

## Routes

- `GET /api/v1/github/connection/callback` is the public OAuth callback.
- `GET /api/v1/github/connection/install/callback` is the public GitHub App Setup URL callback.
- `GET|DELETE /api/v1/github/connection` and
  `POST /api/v1/github/connection/authorize` are owner/builder-only.
- `GET /api/v1/github/repositories` and repository branch discovery are owner/builder-only.
- `/api/v1/projects/:projectId/repositories` lists and manages project mappings.
- `POST /api/v1/webhooks/github` verifies the exact raw body with HMAC-SHA256.

Stable errors include `FEATURE_DISABLED`, `FORBIDDEN`, `NOT_FOUND`, `DUPLICATE_REPOSITORY`,
`BRANCH_NOT_FOUND`, `GITHUB_NOT_CONNECTED`, `GITHUB_ACCESS_LOST`, and `GITHUB_UNAVAILABLE`.

After OAuth, AgencyOS synchronizes the authorized user's installations. When none are accessible,
it continues to the app installation URL using `GITHUB_APP_SLUG` and a fresh single-use state. The
Setup URL callback verifies the returned installation ID through the user's GitHub token before
accepting it.

## Agent metadata

Mapped MCP tools provide live branch-scoped commit timestamps, pull-request lists and merge
timestamps, known pull-request details, and the latest branch push event recorded by AgencyOS.
Metadata tools never return patches or source. When a recorded push event is unavailable, agents
may report the latest commit committer time only when they label it as a commit time rather than a
push time.

The GitHub App webhook must subscribe to push events. Signed push payloads update branch activity
using the webhook receipt time and delivery ID. Repeated delivery IDs do not change the recorded
push time.

## Source lifecycle

Source questions are resolved to immutable commit SHAs. A repository-scoped zip archive is
downloaded with compressed, extracted, entry-count, and timeout limits. Every archive entry is
validated before any write; unsafe paths and non-regular Unix file types are rejected. Files are
staged read-only beneath the existing disposable agent workspace without a Git remote.

Commit-change questions stage both the requested commit and its first parent when available.
Agents compare those local trees without GitHub CLI or direct GitHub credentials. Root commits and
unavailable parent snapshots remain readable as single snapshots with a clear comparison notice.

Every source attempt creates `GithubRepositoryAccessAudit` with project, mapping, repository,
actor, agent, requested ref, resolved SHA, timing, outcome, and safe error category. The archive,
source, and installation token are never persisted. The agent restores directory
permissions and removes the full workspace in its existing `finally`.

Prepared snapshots support bounded list, text search, line-range read, and two-SHA file comparison
operations. Every operation selects an already prepared repository and exact commit, rejects path
traversal, symlinks, `.git`, binary files, and oversized text, and returns immutable file/line
coordinates. These operations use Node filesystem APIs and never execute repository code.

Installation suspension, deletion, or repository removal changes affected mappings to
`ACCESS_LOST`. Re-adding repository access does not silently reactivate a mapping; an authorized
builder or owner must use Test access.
