/**
 * VYBZ Firestore Security Rules Test Specification (Phase 0 Payload-First TDD)
 * Validates the "Dirty Dozen" adversarial payloads against the hardened rules invariants.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const dirtyDozenPayloads: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Post Create',
    collection: '/posts/p1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { authorId: 'uid_victim', caption: 'Spoofed' },
  },
  {
    id: 2,
    name: 'Shadow / Ghost Field Injection on Profile',
    collection: '/users/uid_evil',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'uid_evil', isVerified: true, role: 'admin' },
  },
  {
    id: 3,
    name: 'PII Read Leak on Private Info',
    collection: '/users/uid_victim/private/info',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payload: { actorUid: 'uid_evil' },
  },
  {
    id: 4,
    name: 'Path ID Poisoning',
    collection: '/posts/invalid$id!with/junk',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { authorId: 'uid_evil' },
  },
  {
    id: 5,
    name: 'Unverified Email Write',
    collection: '/posts/p_unverified',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { email_verified: false },
  },
  {
    id: 6,
    name: 'Fake Client Timestamp',
    collection: '/posts/p_backdate',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 7,
    name: 'Orphaned Comment Write',
    collection: '/posts/nonexistent_post/comments/c1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { postId: 'nonexistent_post', text: 'Orphan' },
  },
  {
    id: 8,
    name: 'Non-Atomic Like Inflation',
    collection: '/posts/p1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { likesCount: 99999 },
  },
  {
    id: 9,
    name: 'Unauthorized Post Caption Edit',
    collection: '/posts/p1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { actorUid: 'uid_evil', caption: 'Hijacked' },
  },
  {
    id: 10,
    name: 'DM Eavesdropping / Injection',
    collection: '/chats/dm_alice_bob/messages/m1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { actorUid: 'uid_evil', text: 'Sneak in' },
  },
  {
    id: 11,
    name: 'Unbounded Array / Payload Overflow',
    collection: '/chats/c_overflow',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { participantIds: Array.from({ length: 15 }, (_, i) => `u_${i}`) },
  },
  {
    id: 12,
    name: 'Blanket Collection Scraping',
    collection: '/follows',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { unfiltered: true },
  },
];
