# Changelog

This project follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and intends to use [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Initial open-source preparation: web app, API, shared packages, services and documentation.
- Custom access roles: owners name a role, choose the modules it can open, and assign it from the team page or an invite. Enforced in the API, sockets, MCP and the web app, with a change history.
- Company rules under Settings for the owner and HR: time zone, working days, grace period, leave types, quotas and limits, the manager approval step and reminder timing, effective-dated and audited.

### Changed

- A shift can leave its grace period blank to follow the company rule. Existing shifts keep their value.
- Only owners can change an owner's sign-in details.
- Changing a sign-in email cancels that account's pending password and invite links and signs out its other sessions.

### Removed

- The Hiring module: job positions and openings, candidates, interviews, the question bank, CV upload and fill, and careers mailbox import. A migration drops its tables and their data, so back up the database first if you need it. `MICROSOFT_CAREERS_MAILBOX` is no longer read. Custom roles lose Hiring; a role that had only Hiring is kept with no access.
