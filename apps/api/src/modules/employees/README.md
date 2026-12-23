# Employees API

Owner and HR users manage one HR profile per AgencyOS user through `/api/v1/employees`.

OWNER and HR users may relink or delete an HR profile. Relinking requires an eligible active user without another employee record. Deletion removes the HR profile and its private documents, and preserves the AgencyOS user account. Both actions are validated transactionally and audited.

## Routes

All require OWNER or HR and are team-only: `GET /`, `POST /`, `PATCH /:userId` (including relink via a new `userId`), `DELETE /:userId`.

- `GET /settings/options` and `PUT /settings/options` manage active department and designation choices. Archived choices remain on existing records.
- `GET /:employeeId/documents` lists metadata, `POST /:employeeId/documents` uploads one multipart file, and `GET /:employeeId/documents/:documentId/content` downloads the matching employee’s file. Document routes use the HR profile ID and require Owner or HR access. CNIC uploads replace the selected side. Additional uploads create a separate attachment.
