# Files

Account and project files with list/grid views, upload, preview, sharing and AI extraction state.

## Routes

- `/files` — file library (also embedded per project via `projectId`/`embedded`)
- `/files/public/:slug` — `public-file.tsx`, password-aware public download page

## Structure

- `index.tsx` — filters, view toggle, pagination, delete confirmation
- `api/files-api.ts` — HTTP; `hooks/use-files.ts` (list, options, delete, upload, preview URL), `use-file-sharing.ts`, `use-file-share-dialog.ts` (share and public link)
- `components/` — `files-filter-bar`, `file-list-view`, `file-grid-view`, `upload-modal`, `preview-modal`, `content-search-results`, `make-ai-ready-button`, `file-icon`

## Notes

- "Search inside content" switches to the file-intelligence search (`features/file-intelligence`)
- The extraction status filter and the make-ai-ready action are hidden from clients
- Builders do not see the account filter; clients do not see account or extraction filters
- Filters use `SelectMenu`
