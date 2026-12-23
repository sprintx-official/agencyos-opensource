# Contributing

Thanks for helping. The project has no license yet, so maintainers cannot accept outside contributions until one is chosen.

## Setup

Follow [docs/getting-started.md](docs/getting-started.md).

## Workflow

1. Open an issue before a large change.
2. Branch from `main` and keep the pull request focused.
3. Run the checks below and fill in the pull request template.

```bash
pnpm db:generate
pnpm build
pnpm lint
pnpm exec tsc --noEmit -p apps/web/tsconfig.json
pnpm exec tsc --noEmit -p apps/api/tsconfig.json
pnpm --filter @agencyos/api test
```

`pnpm exec husky` installs a pre-commit hook that also runs lint-staged, `knip`, a migration safety check, a dependency audit and a lockfile check.

## Conventions

- File names are kebab-case and files stay under 400 lines.
- Features live in `apps/web/src/features/<name>/` and API modules in `apps/api/src/modules/<name>/`.
- Request and response contracts belong in `packages/types` and `packages/validation`.
- Ask before adding a dependency.
- Change the database only through a migration (`pnpm db:migrate:dev`).
- Never commit secrets or real customer data, including in tests and fixtures.
- Log with Pino, not `console.log`.

More: [docs/conventions.md](docs/conventions.md).

## Conduct and security

Follow the [code of conduct](CODE_OF_CONDUCT.md). Report vulnerabilities as described in [SECURITY.md](SECURITY.md), not in public issues.
