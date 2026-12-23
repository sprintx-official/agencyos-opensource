# Connecting AgencyOS BD to your AI assistant

The AgencyOS BD MCP server lets ChatGPT, Claude (desktop or CLI), Cursor, and other MCP-capable AI clients read your BD data directly — accounts, conversations, meetings, transcripts, files, opportunities, and more — so the AI can summarize, draft replies, and prep you for meetings without you copy-pasting context.

It's **read-only**. The AI cannot create or change anything in AgencyOS. Tokens are scoped to whatever you yourself can see in AgencyOS.

You can revoke access any time. There's no shared inbox, no shared token — every BD user connects their own AI clients with their own credentials.

---

## Quick decision: which auth to use?

You have two options, and which one to pick depends on your client:

| Client                       | Use this auth | Why                                        |
| ---------------------------- | ------------- | ------------------------------------------ |
| **Claude desktop app**       | OAuth         | Their connector UI requires HTTPS + OAuth  |
| **ChatGPT** (web or desktop) | OAuth         | Same — connector UI requires HTTPS + OAuth |
| **Claude Code (CLI)**        | PAT           | Faster for power users; PAT in config file |
| **Codex CLI**                | PAT           | Same                                       |
| **Cursor**                   | PAT           | Same                                       |

If you're a non-developer just using the desktop apps, **OAuth is what you want**. If you live in the terminal, **PATs** are friendlier.

---

## Option A — OAuth (Claude desktop / ChatGPT)

Pre-condition: your team's AgencyOS API is deployed at an HTTPS URL. Ask your administrator if you don't know it. Below it's `https://api.agencyos.example` — replace with your real URL.

### Claude desktop

1. Open Claude desktop. Go to **Settings → Connectors → Add custom connector**.
2. **Name:** `AgencyOS BD`
3. **URL:** `https://api.agencyos.example/api/v1/mcp`
4. (Leave OAuth Client ID and Secret empty — Claude will register itself dynamically.)
5. Click **Add**.
6. Claude opens a browser tab to `https://app.agencyos.example/oauth/consent?...`. If you're not logged in, log in.
7. The consent screen shows what's being requested (read-only access to your BD data). Click **Allow**.
8. Browser redirects back; Claude desktop completes the handshake.
9. The connector now shows **Connected** with 16 tools listed underneath.
10. In any chat, try _"Summarize the [account] account"_ — Claude will fetch the data and respond.

### ChatGPT

1. In ChatGPT, **Settings → Connectors → Add custom connector**.
2. Same URL: `https://api.agencyos.example/api/v1/mcp`. Add. Authorize via the same consent flow.
3. In a new chat, the AgencyOS BD tools are available.

### Revoking OAuth access

In Claude desktop / ChatGPT, find the connector and click **Disconnect** or **Remove**. That stops the client from using the tokens. To **also** invalidate the tokens on the server side (so even if the client kept them they'd stop working), ping `#engineering` to drop the OAuth client row.

---

## Option B — Personal Access Token (CLI tools)

### Generate a PAT

1. Open AgencyOS web app.
2. Go to **Settings → Personal Access Tokens**.
3. Click **+ New token**.
4. Name it after the client you'll use it in (e.g. `Claude Code`, `Codex`, `Cursor`).
5. Pick an expiry. 1 year is fine for personal use.
6. Click **Generate**.
7. **Copy the token immediately.** It starts with `agos_pat_`. You won't see it again — generate a new one if you lose it.

### Claude Code (CLI)

```bash
claude mcp add agencyos-bd \
  --transport http \
  --url https://api.agencyos.example/api/v1/mcp \
  --header "Authorization: Bearer agos_pat_YOUR_TOKEN"
```

In a Claude Code chat, run `/mcp` to confirm `agencyos-bd` is connected with all 16 tools. Then try a prompt.

### Codex CLI

Edit `~/.codex/config.toml` (or wherever your Codex MCP config lives) and add:

```toml
[mcp_servers.agencyos-bd]
type = "http"
url = "https://api.agencyos.example/api/v1/mcp"
headers = { "Authorization" = "Bearer agos_pat_YOUR_TOKEN" }
```

### Cursor

`~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "agencyos-bd": {
      "type": "http",
      "url": "https://api.agencyos.example/api/v1/mcp",
      "headers": {
        "Authorization": "Bearer agos_pat_YOUR_TOKEN"
      }
    }
  }
}
```

### Revoking a PAT

In **Settings → Personal Access Tokens**, click the trash icon next to the token. Confirm. The token is invalidated immediately — every connected client that was using it will stop working on its next call.

---

## What the AI can do once connected

- **Summarize an account.** _"Summarize the Acme account."_ → gives you a one-page status with contacts, projects, recent meetings, recent client messages, files, docs.
- **Prep for a meeting.** _"Prep me for the Acme call. Pull notes from the last meeting."_ → reads `keyOutcomes` and (if needed) full transcripts, surfaces talking points.
- **Draft a reply.** _"Draft a follow-up to the latest message from Acme based on what we discussed in the kickoff meeting."_ → reads the conversation thread and meeting transcript, writes a draft you can edit.
- **Find stale accounts.** _"Which Engaged accounts haven't been contacted in 14+ days?"_ (Limited support — works for accounts you've already pointed it at; the v1 MCP doesn't support cross-account queries.)

The AI **cannot**:

- Send messages, log touches, update accounts, mark opportunities reviewed, or do anything else that mutates state. Read-only by design.
- See `ProjectCredential`s (API keys, secrets) — deliberately excluded.
- See accounts you don't have access to in AgencyOS.

---

## Activity / audit log

Every tool call your AI makes is logged. To see what your AI has been doing:

1. **Settings → Personal Access Tokens** (PAT path) or **Settings → Connectors** (OAuth path).
2. Click the **activity** (lightning) icon next to the relevant token / connector.
3. A drawer opens showing recent calls — tool name, time, success/fail, duration. Refreshes every 5 seconds.

If you see something unexpected (a tool you didn't ask the AI to call, or a call from a client you don't recognize), revoke the token / connector and let `#engineering` know.

---

## Troubleshooting

**"Failed to connect" in Claude desktop / ChatGPT**

- Confirm the URL is correct and starts with `https://`.
- Check `#engineering` — the API may be temporarily down.

**"Invalid or expired token"** (PAT path)

- The token was revoked, expired, or you typo'd it. Generate a new one and update the client config.

**"Authorization request expired or invalid"** (OAuth path)

- The consent link is single-use and expires after 10 minutes. Just retry the connection from the client.

**The AI says it can't find an account I know exists**

- The AI is scoped to what _you_ can see in AgencyOS. If you can see the account in the web app, the AI should too. If the AI claims `not_found`, double-check the spelling — try `resolve_account` with a partial name.

**The AI gives outdated info**

- The MCP fetches live each call — there's no caching on our side. If the data looks wrong, it's wrong in AgencyOS. Refresh the web app and check.

---

## Privacy & confidentiality

- Tokens never leave your machine for PAT clients.
- For OAuth (desktop / ChatGPT), tokens are stored encrypted on the AI vendor's side. They're scoped per-user — no one else gets to use yours.
- All data flows over HTTPS (in production).
- Don't paste your PATs into shared chats, code reviews, public docs, or anywhere else they might leak. If you ever do, revoke immediately and generate a new one.
- This data is private to your team. The AI's output is yours; treat it like any other internal document.
