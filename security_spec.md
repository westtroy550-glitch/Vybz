# VYBZ Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation**: Email addresses and theme preferences live strictly in `/users/{userId}/private/info` and are readable/writable only by `request.auth.uid == userId`. Public `/users/{userId}` documents contain zero PII.
2. **Identity Integrity**: Every created profile, post, like, comment, chat message, and follow must set its owner/author/sender UID field to `request.auth.uid` and must preserve it as immutable on updates.
3. **Server Timestamp Integrity**: `createdAt` and `updatedAt` must strictly equal `request.time`.
4. **Master Gate & Relational Integrity**: Comments and likes require the parent `/posts/{postId}` to exist. Chat messages require the parent `/chats/{chatId}` to exist and the sender to be a participant (for DMs) or verified user (for public channels).
5. **Atomic Counter Synchronization**: Creating/deleting a like must atomically increment/decrement `/posts/{postId}.likesCount` by 1 in the same Firestore batch (`existsAfter` / `getAfter`). Creating a comment must atomically increment `commentsCount` by 1.
6. **Strict List Query Enforcement**: Every `allow list` rule evaluates `resource.data` directly (e.g., `resource.data.visibility == 'public'`, `resource.data.isPublic == true`, or `request.auth.uid in resource.data.participantIds`), preventing blanket scraping.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Post Create**: Attacker `uid_evil` attempts to create `/posts/p1` with `authorId: "uid_victim"`. Expected: `PERMISSION_DENIED`.
2. **Shadow / Ghost Field Injection on Profile**: Attacker creates `/users/uid_evil` with extra field `isVerified: true` or `role: "admin"`. Expected: `PERMISSION_DENIED`.
3. **PII Read Leak**: Attacker `uid_evil` attempts `get` on `/users/uid_victim/private/info`. Expected: `PERMISSION_DENIED`.
4. **Path ID Poisoning**: Attacker attempts to create `/posts/invalid$id!with/junk` or 200-char ID. Expected: `PERMISSION_DENIED`.
5. **Unverified Email Write**: User with `email_verified == false` attempts to create a post or send a chat message. Expected: `PERMISSION_DENIED`.
6. **Fake Client Timestamp**: Attacker creates a post with backdated `createdAt` (`timestamp(2020, 1, 1)` != `request.time`). Expected: `PERMISSION_DENIED`.
7. **Orphaned Comment Write**: Attacker creates `/posts/nonexistent_post/comments/c1`. Expected: `PERMISSION_DENIED`.
8. **Non-Atomic Like Inflation**: Attacker creates `/posts/p1/likes/uid_evil` without atomically incrementing `posts/p1.likesCount` by exactly `1` (or tries to set `likesCount: 99999`). Expected: `PERMISSION_DENIED`.
9. **Unauthorized Post Caption Edit**: Attacker `uid_evil` attempts to update `caption` on a post owned by `uid_victim`. Expected: `PERMISSION_DENIED`.
10. **DM Eavesdropping / Injection**: Attacker `uid_evil` (not in `participantIds`) attempts to read or write `/chats/dm_alice_bob/messages/m1`. Expected: `PERMISSION_DENIED`.
11. **Unbounded Array / Payload Overflow**: Attacker attempts to create a chat room with 15 participants (`participantIds.size() > 10`) or a 5,000-character message (`text.size() > 1000`). Expected: `PERMISSION_DENIED`.
12. **Blanket Collection Scraping**: Attacker runs an unfiltered `list` query on `/follows` or `/chats` without matching `resource.data` security predicates. Expected: `PERMISSION_DENIED`.
