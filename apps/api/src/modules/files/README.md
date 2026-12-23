# Files

Attachment listing, download/preview URLs, sharing and public links. Files are stored in R2; rows are `Attachment`.

## Routes (`/api/v1/files`, auth required, CLIENT allowed unless noted)

- `GET /` — paginated list (`page`, `limit` up to 200, `type`, `extractionStatus`, `search`, `sort`, scope filters). CLIENTs only see their projects.
- `GET /:id`, `GET /:id/children` — metadata and archive children.
- `GET /:id/download`, `GET /:id/preview` — 1-hour signed URLs. Preview is inline only for images (not SVG), video, audio, PDF and plain text.
- `GET /:id/content` — raw bytes for images, PDF, markdown and DOCX (no SVG).
- `DELETE /:id` — soft delete; uploader or OWNER.
- Team only, uploader or OWNER: `POST /:id/share`, `DELETE /:id/share/:userId`, `POST /:id/public`, `DELETE /:id/public`.
- `GET /api/v1/projects/:projectId/files` — file picker for a project (`search`, `allProjects=true`).

## Public routes (`files.public.router.ts`, no auth, rate limited)

- `POST /api/v1/public/files/:slug` — metadata for a public link (optional `password`).
- `POST /api/v1/public/files/:slug/download` — signed download URL.

## Access

`files.access.service.ts` decides access: OWNER and BD roles see everything; others need to be the uploader, a project member, the opportunity assignee, a conversation participant, a doc viewer or an explicit share. Inaccessible files answer 404.
