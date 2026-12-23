# Credentials

Per-environment secrets (`ProjectCredential`) that live inside vault environments (see `../vault`). Router: `credentials.router.ts`; logic and Prisma: `credentials.service.ts`.

## Routes

| Route                                                                         | Access                                                                                    |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `GET /` (`accountId`, `projectId`, `environmentId` filters)                   | any authenticated user; rows limited by `credentialAccessClause`                          |
| `POST /`                                                                      | writable environment (owner, creator or EDITOR share; clients only on their own projects) |
| `POST /bulk`                                                                  | same as `POST /`; creates several credentials in one transaction                          |
| `PATCH /:id`, `DELETE /:id` (soft delete)                                     | creator, OWNER, EDITOR share, or EDITOR on the environment when not `restricted`          |
| `POST /:id/shares`, `PATCH /:id/shares/:userId`, `DELETE /:id/shares/:userId` | team only; creator or OWNER                                                               |

## Notes

- `restricted` credentials ignore environment-level access; changing it requires creator/OWNER.
- Moving a credential to another environment requires write access to the target.
- Values are plain JSON in Postgres, not encrypted at rest; access control is the only guard.
