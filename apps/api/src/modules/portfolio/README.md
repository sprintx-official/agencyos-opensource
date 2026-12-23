# Portfolio

Text-first public case studies managed by OWNER and BD.

- Authenticated CRUD: `/api/v1/portfolio`
- Public published catalog: `/api/v1/public/portfolio`
- Assets are stored as role-based Attachments in R2.
- Published entries are available to MCP (`search_portfolio`, `get_portfolio`) for callers that can see finance; Ghazi is excluded.

## Case studies and visibility

- `visibility`: `PUBLIC` (named), `ANONYMOUS` (default; the public API swaps the client name for `anonymousName`, redacts the title, its brand stem and the linked account name from all text, and drops logos, the PDF and quote attribution), `PRIVATE` (left out of the list; detail needs `?token=<shareToken>`).
- `caseStudy` JSON holds the structured sections (schema: `portfolioCaseStudySchema` in `@agencyos/validation`). Images use asset roles `HERO_IMAGE`, `FEATURE`, `UI_KIT`, `QUOTE_PHOTO` (one each) and `GALLERY` (many, ordered by `position`); alt text is required for all five.
- Public: `GET /api/v1/public/portfolio` (list; `includePrivate=true` honoured only with a valid build key) and `GET /api/v1/public/portfolio/:slug` (full case study). Anonymous entries use a hashed public slug built from `anonymousName`, never the real slug.
- Ordering: the public list is returned in `displayOrder` order (set by drag/right-click in the admin list via `POST /reorder`); the website must render it as-is. New entries append to the bottom.
- Public list filters: `featured=true|false` (homepage strip), and term-name filters `category`, `portfolioCategory`, `tag`, `service`, `industry`, `technology` (case-insensitive, combined with AND). Unknown params are a 400.
- `caseStudyOutdated` means canonical text changed after the case-study PDF was uploaded. `POST /:id/case-study/mark-current` clears it after review without re-uploading.
- If `PORTFOLIO_PUBLIC_API_KEY` is set, both public routes require the header `x-portfolio-key`. Unset keeps them open.
- Authenticated asset routes: `PATCH|DELETE /:id/assets/item/:assetId`, `POST /:id/gallery/reorder`, `POST /:id/share-token` (rotate).
