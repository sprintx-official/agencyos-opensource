# File Intelligence

Web side of the attachment extraction pipeline (the API sidecar is gated by `EXTRACTOR_URL`).

## Structure

- `api.ts` — extraction content, audit, retry/cancel/re-extract, dashboard, backfill, search
- `components/extraction-status-pill.tsx`, `file-context-menu.tsx` — status and right-click actions on files
- `components/file-viewer-panel.tsx` with `viewer-content-tab`, `viewer-figures-grid`, `viewer-frames-strip`, `extraction-markdown` — extracted content viewer
- `components/file-extraction-settings.tsx` and `settings/` cards — queue dashboard, extractor version, backfill, recent failures (OWNER, in Settings)
- `use-extraction-failures.ts` — failure count query used by the sidebar
