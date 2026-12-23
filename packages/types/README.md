# @agencyos/types

Shared TypeScript interfaces (API request/response shapes, socket event names) consumed by web and api. CommonJS build to `dist/`.

```bash
pnpm --filter @agencyos/types build
```

Consumers read `dist/`, so rebuild after editing `src/` (`pnpm dev` does this on start). Types only; runtime schemas live in `@agencyos/validation`.
