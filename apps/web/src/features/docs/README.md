# Docs Feature

Unified document management replacing project/client notes. Docs are standalone entities with explicit access control via sharing, tag-based sharing, and public links.

## Structure

- `index.tsx` — `/docs` list and `/docs/:docId` editor
- `public-doc.tsx` — Public doc view (`/docs/public/:slug`)
- `editor.ts` — exports `DocumentRichEditor` and the `DocumentEditorAction` type for reuse
- `api/docs-api.ts` — API client
- `hooks/` — TanStack Query hooks (use-docs, use-doc-tags, use-doc-sharing, use-doc-lookups) and editor state (use-doc-editor, use-document-tiptap-editor)
- `extensions/` — Tiptap extensions (image, banner, table, slash commands)
- `components/` — UI components (sidebar, editor, share popover, tag manager, entity tab)
- `collaboration/` — Document-scoped Hocuspocus provider lifecycle, watcher presence, and room utilities

## Entity tabs

The Docs tab on a project, account, or deliverable renders the same card grid as `/docs`. `docs-entity-tab.tsx` is a thin wrapper: it hands `DocsListPage` an `embedded` flag plus the locked scope (`projectId` / `accountId` / `deliverableId`), and swaps in `DocsEditorView` when a card is opened so the user stays inside the tab instead of routing to `/docs/:id`.

Embedded mode removes both the Client and Project menus from `DocsFilterBar` via `hiddenMenus`: inside a scoped tab neither dimension is meaningful, since a project already belongs to exactly one account. Hidden dimensions are also excluded from the "filters are active" check, so the empty state offers Create Doc rather than Clear filters. New docs created from a tab inherit the locked scope. Import is hidden in embedded mode because `DocsImportDrawer` has no entity scoping.

The card grid sizes on container queries, not viewport breakpoints, so it still reads well in the narrow project-chat pane.

## Live collaboration

Authenticated document pages join `doc:{id}` on the shared `/collaboration` WebSocket endpoint. Presence shows remote watchers beside Share in the document title row; the first three appear as avatars and `+N` opens the complete list with editing or viewing state.

Only the document body is collaborative. Tiptap uses a Yjs `body` fragment with live remote selections and carets. The API persists the Yjs state in `doc_collaboration_documents` and mirrors changed HTML into `Doc.content`, `searchText`, and `lastEditedById`. REST body replacements and appends enter the active Yjs room so they cannot overwrite concurrent edits.

The title remains a separate REST autosave and never includes body HTML. Public document pages remain read-only and do not join collaboration. View-only users participate in awareness but the server rejects body writes. If collaboration is unavailable, the synchronized body remains readable and the client does not fall back to unsafe REST body saves.

`COLLABORATION_ENABLED` / `VITE_COLLABORATION_ENABLED` are the generic flags. The existing `TASK_COLLABORATION_ENABLED` / `VITE_TASK_COLLABORATION_ENABLED` flags continue to enable the shared endpoint for backward compatibility.

## Slash commands

Type `/` at the start of a block or after whitespace to open the command menu. Continue typing to filter, including multiword searches. Up/Down navigate, Left/Right switch columns, and Enter or Tab selects. Escape and outside clicks leave the typed slash text intact. A query with no matching command becomes ordinary text. URLs, code, links, IME composition, and read-only documents do not open the menu.

The menu supports normal text, Heading 1–4, checklists, bulleted/numbered/toggle lists, banners, code blocks, block/pull quotes, tables, and dividers. Toggle titles are editable; their separate arrow controls collapse content locally, and Enter moves into the body. Person, task, and page references use existing accessible-record APIs and insert atomic chips. References do not change document permissions or notify users.

Slash state and the gray search decoration stay local and never enter saved HTML or collaboration data. Formatting and reference insertion each form a separate undo action, including in Yjs documents. New block/reference nodes are represented in the browser, public reader, and API collaboration schema. Task descriptions use `DocumentRichEditor` too but do not enable the slash extension.

## Contextual controls

Selecting editable text shows a compact toolbar with a current-block style dropdown and inline formatting for bold, italic, strikethrough, code, highlight, and color. The dropdown switches between normal text, Heading 1–4, and supported block types while preserving content and inline marks. Right-click a text block to open Turn into; tables retain their existing context menu. Block insertion stays in the slash menu.

Icon-only Add sub-page and Share actions remain beside the title with accessible labels and tooltips. More document actions contains Copy text and Pin/Unpin. Viewers retain Copy and Share without editing controls. Menus support arrow keys, Home/End, and Escape with focus restoration.

## Version history

Editors can open **History** from the document toolbar or **Version history** from document context menus. The full-screen view shows the current version first, loads older previews on demand, highlights additions and removals against the immediately previous checkpoint, and discloses every contributor grouped into that checkpoint. On mobile it opens with the timeline and drills into a selected preview.

History covers the document title and body and is retained for the record's lifetime. Restoring an older version preserves the state it replaces and creates a new revision, so the operation is reversible. View-only and public document users do not receive history entry points.

Reusable editing is exported from `editor.ts` as `DocumentRichEditor`, which composes `createDocumentExtensions` (common browser schema) and `DocEditorSurface` (slash, selection, banner, block and table controls) with the existing RichEditor lifecycle and accepts optional context-menu actions. Task editors use it as well as documents. Image configuration stays specific to each consumer. The API uses `createDocumentEditorExtensions` for the corresponding serialization schemas.
