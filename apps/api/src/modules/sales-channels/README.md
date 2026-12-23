# Sales Channels Module

Sales channels (Upwork/Fiverr profiles, gigs, landing pages, ad campaigns) with daily analytics entries. Mounted at `/api/v1/sales-channels`. Team-only; OWNER, BD and BD_MANAGER.

## Routes

- `GET /` (filters `type`, `platform`, `status`), `GET /:id` (with the latest 90 analytics rows), `POST /`, `PUT /:id`, `DELETE /:id` (soft delete)
- `POST /analytics` — upsert one day's analytics for a channel (`channelId`, `date`, impressions, clicks, conversions, spend)
- `/:id/analytics` (`channel-analytics.router.ts`): `GET /` (date range), `GET /summary`, `GET /entries` (paginated), `PATCH /:analyticsId`

## Access

BD and BD_MANAGER can only assign a channel to themselves (`assertOwnerIdAssignable`). Services throw `HttpError`s that the global error handler renders.

## Layout

- `sales-channels.service.ts`, `channel-analytics.service.ts` — Prisma logic
