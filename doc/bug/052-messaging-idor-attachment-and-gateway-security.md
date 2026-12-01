# Bug 052 — Messaging Search IDOR, Attachment Hijack/Reuse & WebSocket Gateway Security Gaps

- **Date**: 2026-12-01
- **Status**: Resolved
- **Priority**: P0 (Critical Privacy & Auth)
- **Affected Files**:
  - [messaging.repository.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/messaging/messaging.repository.ts)
  - [attachment.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/messaging/attachment.service.ts)
  - [message.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/messaging/message.service.ts)
  - [send-message.dto.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/messaging/dto/send-message.dto.ts)
  - [messaging.gateway.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/messaging/messaging.gateway.ts)
  - [messaging.controller.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/messaging/messaging.controller.ts)
  - [presence.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/messaging/presence.service.ts)
  - [outbox.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/messaging/outbox.service.ts)

## Problem & Evidence

1. **`[MSG-01]` Conversation Search Cross-Tenant IDOR**: `messaging.repository.ts:176-198` defined `participants: { some: { userId, archived: false } }` inside `where`, then conditionally spread `...(search ? { participants: { some: { userId: { not: userId }, ... } } } : {})`, overwriting the `participants` key in the JS object literal. Searching conversations dropped the caller's membership filter and returned arbitrary platform conversations and emails.
2. **`[MSG-02]` Attachment Conversation Bypass, Metadata Forgery & `BLOCKED` Revival**: `AttachmentService.completeUpload` ignored `:conversationId`, trusted client `dto.publicId` and `dto.bytes`, and allowed updating already-`BLOCKED` attachments back to `AVAILABLE`.
3. **`[MSG-03]` Attachment Re-parenting & Attachment-Only Message Rejection**: An `attachmentId` already linked (`messageId !== null`) could be hijacked onto another message, while `SendMessageDto` rejected attachment-only HTTP messages (`attachmentIds` present with empty `content`).
4. **`[MSG-04]` Messaging Gateway & Controller Security**:
   - Accepted JWT tokens via URL query string (`handshake.query.token`), logging credentials in proxies/history.
   - Configured WS `cors: { origin: '*' }`.
   - Async `handleConnection` could set user online even after `handleDisconnect` fired first (phantom online state).
   - `handleTypingStop` lacked participant check; `handlePresenceQuery` allowed stalking arbitrary user IDs without relationship checks; rate limiting was keyed per `socket.id` rather than `userId`; unvalidated WS payload crashed on `.trim()`.
   - Counterpart `email` leaked in `GET /conversations/:id` participant user payload; `markRead` did not verify `lastReadMessageId` belongs to the conversation; `PresenceService.lastSeen`/`typing` maps grew unbounded; `OutboxService` lacked stalled `PROCESSING` recovery.

## Possible Problems It Can Cause

- Any authenticated user can search and read private DM metadata and emails belonging to unrelated brands/creators.
- Attackers can attach files across conversations, spoof file size limits, reactivate blocked malware attachments, or hijack attachments between messages.
- Attachment-only uploads fail on HTTP send.
- Stolen JWTs via proxy logs, phantom online indicators, presence stalking, and socket crash DoS.

## How to Resolve It

1. Combine caller membership and search conditions using Prisma `AND: [ ... ]` in `messaging.repository.ts` so caller membership is always enforced.
2. Enforce `attachment.conversationId === conversationId`, reject `BLOCKED` or already-linked (`messageId !== null`) attachments, verify `publicId`/`resourceType` against server-issued `objectKey`, and bound `bytes` strictly (`<= MAX_ATTACHMENT_SIZE`).
3. Allow empty/optional text content in `SendMessageDto` when at least one valid attachment is supplied (`ValidateIf`), while continuing to reject empty text without attachments.
4. Harden `MessagingGateway`: restrict origin allowlist, authenticate cleanly without query-string token preference (preferring `handshake.auth.token` / `Authorization` header), check socket connectedness after `await` in `handleConnection`, verify participant membership on `typingStop`, authorize `presence:query` to shared conversation contacts only, key rate limits per `userId`, validate WS send payloads defensively, strip `email` from public conversation participant projections, validate `lastReadMessageId` belongs to the conversation, add map pruning in `PresenceService`, and add stale `PROCESSING` recovery in `OutboxService`.

## Resolution & Verification

- Preserved conversation participant filter alongside `search` using `AND`, stripped `email` from public message/conversation projections, guarded atomic attachment binding (`messageId: null`) and `conversationId` validation on upload completion, validated `lastReadMessageId` belongs to `conversationId`, bounded `PresenceService` maps, recovered stale `PROCESSING` outbox events, allowed attachment-only sends in `SendMessageDto`, and enforced origin allowlist, `client.connected` disconnect checks, `typingStop` room membership checks, peer-scoped `presence:query`, userId rate limiting, and removed WS query token leakage in `MessagingGateway`.
- Verified in `apps/backend/test/messaging-social-security-audit.spec.ts` and `src/modules/messaging/messaging.service.spec.ts`.
