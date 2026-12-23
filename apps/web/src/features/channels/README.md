# Channels

Team channels are `CHANNEL` conversations listed in the Conversations sidebar. This feature holds the create and member-management dialogs and the channel REST client.

## Files

- `api.ts` — `fetchChannel`, `createChannel`, `renameChannel`, `archiveChannel`, `addMembers`, `removeMember`
- `types.ts` — `Channel` and request input types
- `channel-permissions.ts` — `canCreateChannelForRole`, `canManageChannelForUser` (UI gating only; the API enforces access)
- `components/create-channel-dialog.tsx` — name plus initial members, then navigates to the new channel
- `components/channel-share-dialog.tsx` — add/remove members (read-only for users who cannot manage)
- `hooks/use-channel-users.ts` — user list for the member pickers

Rename, archive and member management are triggered from the Conversations sidebar context menu and the channel header (`features/conversations`).
