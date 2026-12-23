# Vault

Encrypted environments and credentials per account or project, rendered inside account and project views and the client portal.

## Structure

- `components/vault-view.tsx` — environments and credentials table
- `components/vault-env-form-dialog.tsx`, `vault-share-dialog.tsx`, `vault-credential-dialog.tsx`, `vault-credential-share-dialog.tsx` — forms and sharing
- `components/vault-*-context-menu.tsx` — right-click actions
- `hooks/use-vault-environments.ts`, `use-vault-credentials.ts`, `use-vault-share-candidates.ts`
- `lib/dotenv.ts` — `.env` parsing for bulk import

## Notes

- Only people listed on an environment (plus Owners) can see it
