# @agencyos/validation

Shared Zod 4 schemas used by web and api. The API validates requests with these through the `validate` middleware, and the clients reuse them for forms.

```bash
pnpm --filter @agencyos/validation build
```

Depends on `@agencyos/types`. Consumers read `dist/`, so rebuild after editing `src/`. JSDoc is allowed on exports from this package.
