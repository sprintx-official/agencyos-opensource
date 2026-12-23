# Import Chat

Import a pasted chat export and map it to an account. The paste step has a platform toggle:

- **Fiverr** — messy copy-pasted Fiverr inbox text, parsed by the LLM parser (`parseFiverrWithLLM`), with handle/gig/brief/credential detection.
- **WhatsApp** — an exported `.txt` (iOS `[date, time]` or Android `date, time -`) **or** messages copied from WhatsApp Web/Desktop (`[time, date]`), parsed deterministically by `import.whatsapp-parser.ts` on the API. No handle/gig; system lines go to the noise banner; `<Media omitted>` rows show as file-type messages. Day/month order is inferred (smaller date span wins when ambiguous, with an INFO warning).
  - **Or upload the `.zip`** from WhatsApp's "Export chat → Include media": `whatsapp-zip.ts` unzips it in-browser with `fflate`, drops the chat `.txt` into the paste flow, and pre-attaches the bundled media files to messages whose `<attached: …>` (iOS) or `… (file attached)` (Android) refs match by basename. The existing commit flow uploads them via `/uploads/import-attachments`.

Reparse and "import more messages" inherit the conversation's stored platform.

## Entry point

There is no `/import-chat` route. `ImportChatModal` (global nav and command palette) renders `ImportChat`, and on success opens the owning account's workspace tab. `ImportChat` also runs in `append` and `reparse` modes against an existing conversation.

## Key Components

- `useImportFlow` — reducer-driven wizard state, parse and commit mutations
- `ImportChat` (`index.tsx`) — composes `ContextBar`, `RawContentSection`, `ImportAccountSection`, `OpportunitySection`, `TeamMemberMapping`, `ImportMessageReview`, `ReviewFooterActions`, `ImportSuccess`
- `NoiseBanner`, `MessageRow`, `DetectedGigBadge` — review-step display
- `SavedAgentReview`, `BulkAgentReview`, `InlineAgentMessage`, `AgentApprovalAction` — agent-access review of saved chats
- `extract-handle.ts`, `fuzzy-match.ts`, `whatsapp-zip.ts`, `upload-attachments.ts`, `agent-review-api.ts` — helpers

## Notes

- The existing AI parse response also suggests commercial passages to hide. WhatsApp keeps its deterministic parser and uses a queued detection pass when the import worker is available; otherwise messages can be reviewed manually.
- Imports show each message once in an expanded list. Inspect highlights, adjust hidden text, then approve individually or select multiple pending messages and choose **Approve selected**. Select-all excludes duplicates, blank text and system cards. Messages without a complete AI scan display a manual-review warning. Missing suggestions never grant agent access.
- Originals remain unchanged. Only Unicode code-point ranges, an exact-content digest, status and reviewer attribution are saved in message metadata. Editing content invalidates approval.
- Select text directly in an imported chat message to show **Hide from agents**. Click or keyboard-activate a highlighted passage to show **Restore text**. Changes save immediately, preserve other hidden passages, and reset approval. Cross-message selections and quoted text are excluded; original messages stay unchanged.
- After import, hover a message and click the check icon to **Approve for agents** immediately, retaining existing redactions. The icon also appears on keyboard focus and stays visible on small screens. The same action is available in the right-click menu. Choose **Review agent access** to change redactions or revoke access. Owners and authorized BD roles can review; their normal conversation access still applies.
- MCP message history, previews and search use the reviewed projection even for owners. Search matches and ranks filtered text. Imported attachments and their extracted content are withheld because text review does not approve files.

- Requests the Ghazi quality scan only after all attachment upload attempts finish, so new-message
  screenshots are available when the worker builds its context

The team-member mapping picker includes all non-deleted workspace users, including clients and inactive users. Active users are ordered BD, Owner, BD Intern, Client, Builder/Team Lead, then HR; inactive users appear after every active user. Names are alphabetical within each role, and labels show the role and an Inactive indicator when applicable.

Picker selections override previously detected participant mappings when importing or reparsing. Clearing a selection also clears the detected user instead of silently restoring it.

### Bulk review of saved chats

Owners and authorized BD reviewers can open **Review agent access** in an imported conversation header, then **Scan with AI**. The existing worker scans saved text on a separate `import.commercial-review` queue, so older parser workers cannot consume review jobs. The queue serializes scans of the same conversation. It scans text in bounded batches without reparsing messages. The scan runs in the background and the panel remembers its job ID for the current browser session; no chat text is stored there. Reopening the panel shows saved suggestions.

AI output is always pending. The panel shows the current page as an expanded message list. Check highlights, select messages, then **Approve selected** to save them together. Selection applies only to the current page. Each approval retains redactions and uses the content digest; partial failures report successful and failed counts separately. Individual approval saves immediately. Redaction edits can be saved with **Save changes** or included in approval. The panel pages through saved text; files and system offer cards remain excluded. Approved current messages and complete current suggestions are skipped on subsequent scans. Failed suggestions remain available for manual review or retry. New messages imported after a scan starts need a later scan.

The API rechecks the requester's current role and conversation access during the scan. Suggestion writes compare the original content, timestamp and metadata, preserving concurrent edits and human approvals. Edited message content invalidates approval through the existing digest check. The AI detector uses the Anthropic structured-output helper with tools disabled for this scan.
