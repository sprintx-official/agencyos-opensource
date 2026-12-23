# AgencyOS Mac bridge

A Claude Code add-on (a "channel") that lets you give orders to Claude Code on your Mac from Claude somewhere else, for example by voice to Claude in a Google Meet call:

> "Claude, tell my Mac to run the tests in agencyos and tell me if they pass."

Claude in the meeting drops the order in your AgencyOS mailbox with the AgencyOS connector. This add-on picks it up, Claude Code does the work on your Mac in the chat you have open, and writes a short answer back. Ask "Claude, is my Mac done?" and the meeting Claude reads it to you.

Your Mac only reaches out to AgencyOS. Nothing on it is opened to the internet.

## What you need

- Node.js 20 or newer and Claude Code on the Mac.
- The AgencyOS connector added to Claude (claude.ai settings, Connectors), so Claude in meetings can send orders.
- Channels are a Claude Code research preview. On Team or Enterprise plans an admin must switch channels on. Claude in meetings must be allowed to use members' connectors.

## Set up once

1. In AgencyOS go to Settings, Personal Access Tokens, and generate a new token. Tick **For the Mac add-on only** and copy the token. It can only receive orders; it can't read any AgencyOS data.
2. Install the add-on:

   ```sh
   cd services/mac-bridge
   npm install
   ```

3. Register it with Claude Code for every project (replace the token and the path):

   ```sh
   claude mcp add agencyos-mac -s user \
     -e AGENCYOS_COMPUTER_TOKEN=agos_pat_... \
     -- node /full/path/to/services/mac-bridge/bridge.mjs
   ```

   For a dev server add `-e AGENCYOS_API_URL=https://api.example.com`. The default is `http://localhost:4000`.

## Every time

Start Claude Code with the add-on switched on, in the folder you want it to work in:

```sh
claude --dangerously-load-development-channels server:agencyos-mac
```

Add `--resume` (or `--continue`) to carry on an existing chat. Claude Code asks you to confirm the add-on once per start. Orders show up in the chat as `← agencyos-mac: ...`.

Keep the Mac awake while you're in the meeting. Orders that wait more than 15 minutes expire.

Claude Code still asks before risky steps, and you're not at the keyboard during a call. Pick the permission mode you are comfortable with before the meeting (Shift+Tab), for example accept-edits. If a step needs your answer, Claude reports the question back instead of waiting.

Run only one Claude Code session with this add-on at a time; the first one to ask gets each order.

## Test

```sh
npm test
```
