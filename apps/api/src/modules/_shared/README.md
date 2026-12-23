# \_shared

Helpers shared by the HR checklist modules and their neighbours.

- `checklist.ts` — `ChecklistError` (also used by hiring and assets), `assertAssignableUser`, `parseDateOnly`.
- `prisma-errors.ts` — `isUniqueViolation` (P2002).
- `validated-query.ts` — typed access to `req.query` after `validate(schema, 'query')`.
