# Opportunities Module

Jobs and inbound/outbound inquiries. Mounted at `/api/v1/opportunities`.

## Access

- Team-only. OWNER and BD roles have full access; BUILDER can only read an opportunity by id and use `comments`, `timeline` and `attachments` on it.

## Routes

- CRUD (`opportunities.router.ts`): `GET /`, `GET /subcategories`, `GET /:id`, `POST /`, `PUT /:id`, `PATCH /:id/status`, `PATCH /:id/contact` (link/unlink an account contact), `DELETE /:id`
- Per-opportunity sub-routers behind `guardOpportunityAccess`: `/:id/attachments` (list, attach, detach), `/:id/comments` (list, mentionables, create, reactions), `/:id/timeline`

## Structure

- `opportunities.service.ts` — CRUD
- `opportunity-attachments.service.ts`, `opportunity-comments.service.ts`, `opportunity-timeline.service.ts` — sub-resource logic
