# Uploads

Multipart file upload to R2, creating `Attachment` rows and queueing text extraction. Mounted at `/api/v1/uploads`; all routes require auth.

## Routes

- `POST /` — up to 20 files (field `files`, 100 MB each). Body fields: `projectId`, `accountId`, `deliverableId`, `docId` (all optional).
- `POST /import-attachments` — up to 50 files; `messageIds` is a JSON array aligned by position with `files`. Team only.
- `POST /import-attachments/uploads` (+ `/part-url`, `/complete`, `/abort`) — direct-to-R2 multipart upload for large imported-message attachments (64 MB parts, up to 50 GB per file). Team only.

## Access

- CLIENT: only `projectId`, and it must be one of their projects; other targets are dropped.
- Team: project/deliverable via `projectRoleWhereClause`, account via `bdWhereClause` (BUILDER cannot target accounts), doc needs edit permission, message targets need conversation read access.

## Files

- `uploads.service.ts` — access checks, `storeAttachments` (rolls back R2 objects and rows on failure).
- `uploads.schema.ts` — body validation.
- `uploads.file-size.ts` — exact size projection for files over the 32-bit column.
