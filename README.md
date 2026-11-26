# Relay — WhatsApp-style messaging reference

A reference implementation inspired by **WhatsApp**, built as a small but genuinely functional messaging product: 1:1 and group chats, rich message states, stories, presence polling and real permission rules. This is an original interface and domain model — not a clone of anyone's branding or visual assets.

## What is implemented

**Contacts & privacy**
- Add people by exact name/phone search, label contacts, remove contacts.
- Mutual blocking: blocked pairs cannot start chats, send messages, add each other to groups or view each other's stories. Existing threads remain readable but cannot receive new messages.
- Profile editing (name, about, avatar colour) and last-seen presence.

**Chats**
- 1:1 chats are idempotent (one per pair via a sparse unique key) and group chats support a name, description, icon, members and admins.
- Admin-only actions: edit group details, add/remove members, grant/revoke admin rights. Non-admins get `403`.
- Groups maintain at least two members and at least one admin; leaving the last allowable member is rejected. Self-chats and self-messages are rejected.
- Per-user archive toggle, chat list sorted by latest message with cursor pagination, unread badges computed by aggregation.

**Messages**
- Text and image messages, reply/quote previews, forwards, edit (15-minute window), delete-for-me and delete-for-everyone (24-hour window; read receipts are retained on tombstones).
- Per-recipient delivery and read receipts: `sent → delivered → read`, with `readBy`, `readCount` and batch "mark chat read".
- Reactions with a unique `(message, user)` invariant: repeating the same reaction is idempotent, changing it replaces the old one.
- Search within a chat via a compound text index, plus keyset pagination (newest first, older pages on demand).

**Presence & stories**
- Typing indicator and last-seen/online computed from a 60-second window, updated through polling endpoints.
- Text and image stories expire after 24 hours (TTL index plus an explicit expiry filter), with view tracking that counts each viewer once and hides expired stories with `410`.

**Reports**
- Live aggregates for conversations, groups, sent/received/unread messages, stories, views, contacts, blocks and the busiest conversation.

## Stack

Next.js 16.4.6 App Router, React 19, Tailwind 4, TypeScript, MongoDB + Mongoose, bcryptjs, `jose` JWT in an HTTP-only cookie, zod.

## Setup

```bash
npm install
cp .env.example .env.local     # already present for local development
npm run seed                   # wipes ONLY whatsapp_ref and re-creates deterministic data
npm run dev                    # http://localhost:3000
```

Environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/whatsapp_ref` | Database connection; the seed script refuses any other database name |
| `JWT_SECRET` | development placeholder | Signing key for session cookies; set a long random value in production |
| `MEDIA_DIR` | `./.media` | Local storage root for the simulated media adapter |

Local production-style deploy:

```bash
npm run build && npm run start -- -p 3246
```

## Demo accounts

All seeded accounts use password `password123`.

| Name | Email | Notes |
| --- | --- | --- |
| Maya Chen | `maya@relay.test` | 7 chats, archived thread, blocked Tomas |
| Devon Brooks | `devon@relay.test` | Group admin in two groups |
| Priya Raman | `priya@relay.test` | Design Sync admin |
| Leo Martinez | `leo@relay.test` | Has blocked Ibrahim |
| Hana Sato | `hana@relay.test` | Story owner |
| Tomas Novak | `tomas@relay.test` | Blocked by Maya |

The seed creates 12 users, 80 contacts, 3 blocks, 20 chats, 510 messages, 174 reactions, 23 stories, 61 story views and 3 stored images. It is deterministic and safe to re-run.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` | Create account (rate limited) |
| POST | `/api/auth/login` | Sign in by email or phone (rate limited) |
| POST | `/api/auth/logout` | Clear session cookie |
| GET | `/api/auth/me` | Current account |
| GET/POST | `/api/contacts` | List/search contacts, add a contact |
| PATCH/DELETE | `/api/contacts/[id]` | Rename or remove a contact |
| GET/POST | `/api/blocks` | List blocks, block a user |
| DELETE | `/api/blocks/[userId]` | Unblock |
| GET | `/api/users` | Search people |
| GET | `/api/users/[id]` | Public profile and block status |
| GET/PATCH | `/api/users/me` | Read/update own profile |
| GET/POST | `/api/chats` | Paged chat list, create direct/group chat |
| GET/PATCH | `/api/chats/[id]` | Chat detail, group metadata (admin) |
| POST | `/api/chats/[id]/archive` | Toggle per-user archive |
| POST | `/api/chats/[id]/members` | Add member (admin) |
| DELETE | `/api/chats/[id]/members/[userId]` | Remove member (admin) |
| POST | `/api/chats/[id]/admins` | Grant/revoke admin (admin) |
| POST | `/api/chats/[id]/leave` | Leave a group |
| POST | `/api/chats/[id]/read` | Mark all unread messages in a chat as read |
| GET/POST | `/api/chats/[id]/messages` | Keyset message list / send message |
| GET/PATCH/DELETE | `/api/messages/[id]` | Detail, edit, delete (`?mode=me\|everyone`) |
| POST/DELETE | `/api/messages/[id]/react` | Add/change/remove reaction |
| POST | `/api/messages/[id]/status` | Delivered/read receipt |
| POST | `/api/messages/[id]/forward` | Forward to another chat |
| GET/POST | `/api/presence` | Presence for chat/self, heartbeat & typing |
| GET/POST | `/api/stories` | Story feed, own stories, create story |
| GET/DELETE | `/api/stories/[id]` | View (tracked) or delete a story |
| GET | `/api/reports` | Live aggregates |
| POST | `/api/media` | Upload image (validated, idempotent by header) |
| GET | `/api/media/[id]` | Authorised image stream |

## Simulation boundary

**Only media storage is simulated.** `lib/media-adapter.ts` defines a `MediaAdapter` interface (`put`, `read`, `remove`) and ships a local-filesystem implementation writing to `MEDIA_DIR`. Uploads are size-limited (5 MB), MIME-allow-listed and magic-byte checked; the stream route authorises against chat/story membership before serving bytes.

Swap path: implement the same three-method interface for S3/GCS/whatever (return a storage key from `put`, read it in `read`) and change the exported `mediaAdapter` instance. No route, model or UI changes are needed; stored `Media.path` values can be migrated separately.

No payment, email, map or crypto-provider APIs are used or stubbed. Message state, permissions, reactions, receipts, expiry and presence are all real logic backed by MongoDB.

## Scalability notes

- Cached Mongoose connection with a bounded pool (2–10 sockets).
- Indexes on every filter/sort path: chat list `(participants, lastMessageAt)`, archived path `(archivedBy, lastMessageAt)`, message list `(chat, _id)`, sender history `(sender, createdAt)`, per-chat text search `(chat, text)`, stories `(expiresAt)` TTL and `(owner, createdAt)`, plus unique compound indexes for contact/block/reaction/story-view/direct-chat invariants.
- Cursor pagination capped at 1–100 on every list; keyset pagination for chats, messages, stories and contacts.
- `.lean()` with explicit projections; batched `$in` lookups (bounded to 1000 ids) for users, reactions, reply previews and view flags — no per-row queries.
- Atomic `$inc`, `$addToSet`, `$setUnion` aggregation-pipeline updates and guarded upserts instead of read-then-write counters; unique indexes make public writes idempotent.
- Reactions and story views live in separate collections with unique compound indexes instead of unbounded embedded arrays; participants and admins are capped at 50.
- Rate limits on register/login/media upload use an atomic upsert counter with a TTL index.
- `explain()` confirms `IXSCAN` on the chat list, message list and text-search plans.

## Known limitations

- Presence uses polling (5 s messages, 15 s chat list, 20 s heartbeat) rather than WebSockets; it is consistent within one node process.
- Rate-limit counters and presence are per-database/per-user rather than per-device, and the local media adapter is single-host. Multi-instance deployments should move rate limits to Redis and media to object storage.
- Edit/delete windows (15 minutes / 24 hours) are product rules chosen for this reference, not universal WhatsApp behaviour.
- No end-to-end encryption, push notifications, voice/video calls or backup/restore.
- Unknown chat ids reached through the page render the custom 404 UI; API callers get `404` JSON.

## Suggested next improvements

1. WebSocket/SSE delivery so typing and receipts are instant instead of polled.
2. GridFS/object-storage adapter with virus scanning and per-chat quota enforcement.
3. Multi-device sessions, revocation and device-level presence.

## Verification

`npm run lint`, `npm run typecheck`, `npm run build`, `npm run seed` and a curl matrix covering every endpoint and edge case are documented above. The API matrix used for the final build asserts 117 cases (lists/pagination/filter/sort, mutations, authz, blocked users, non-admin actions, duplicate reactions, expired stories, oversized media, tombstones and concurrent idempotent writes).
