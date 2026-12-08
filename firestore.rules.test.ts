/**
 * Phase 0 Payload-First Security TDD Test Suite
 * Verifies that all Dirty Dozen adversarial payloads are rejected with PERMISSION_DENIED.
 */

export interface DirtyDozenTestCase {
  id: number;
  name: string;
  collection: string;
  docId: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenTestCase[] = [
  {
    id: 1,
    name: 'Self-Approved Registration Escalation',
    collection: 'members',
    docId: 'attacker_1',
    operation: 'create',
    auth: { uid: 'attacker_1', email: 'attacker@example.com', email_verified: true },
    payload: { uid: 'attacker_1', role: 'owner', status: 'approved' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Member Profile',
    collection: 'members',
    docId: 'member_1',
    operation: 'update',
    auth: { uid: 'member_1', email: 'friend1@example.com', email_verified: true },
    payload: { isSuperAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Email Spoof on Marathon Config',
    collection: 'config',
    docId: 'marathon',
    operation: 'update',
    auth: { uid: 'spoof_uid', email: 'kmmbabu@gmail.com', email_verified: false },
    payload: { pointsDailyReview: 5000 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'PII Leak Across Members',
    collection: 'users_private',
    docId: 'member_1',
    operation: 'get',
    auth: { uid: 'member_2', email: 'friend2@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Outsider Timetable Read',
    collection: 'timetable_sessions',
    docId: 'session_1',
    operation: 'get',
    auth: { uid: 'outsider_1', email: 'outsider@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Foreign Daily Review Tampering',
    collection: 'daily_reviews',
    docId: 'member_1_2026-12-07',
    operation: 'update',
    auth: { uid: 'member_2', email: 'friend2@example.com', email_verified: true },
    payload: { questionsCompleted: 0 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Fake Timestamp Forgery',
    collection: 'daily_reviews',
    docId: 'member_1_2026-12-07',
    operation: 'create',
    auth: { uid: 'member_1', email: 'friend1@example.com', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Denial-of-Wallet String Bomb',
    collection: 'timetable_sessions',
    docId: 'session_bomb',
    operation: 'create',
    auth: { uid: 'member_1', email: 'friend1@example.com', email_verified: true },
    payload: { description: 'X'.repeat(50000) },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'ID Poisoning Attack',
    collection: 'personal_goals',
    docId: 'invalid$id!with@spaces',
    operation: 'create',
    auth: { uid: 'member_1', email: 'friend1@example.com', email_verified: true },
    payload: { uid: 'member_1', title: 'Bad ID' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Unbounded Array Injection',
    collection: 'daily_reviews',
    docId: 'member_1_2026-12-07',
    operation: 'create',
    auth: { uid: 'member_1', email: 'friend1@example.com', email_verified: true },
    payload: { subjectsStudied: new Array(50).fill('Math') },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unauthorized Point Minting',
    collection: 'point_transactions',
    docId: 'tx_fake',
    operation: 'create',
    auth: { uid: 'member_1', email: 'friend1@example.com', email_verified: true },
    payload: { uid: 'member_2', points: 999999 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Self-Publishing Unapproved Quote',
    collection: 'quotes',
    docId: 'quote_1',
    operation: 'create',
    auth: { uid: 'member_1', email: 'friend1@example.com', email_verified: true },
    payload: { authorUid: 'member_1', status: 'approved', text: 'Bypass moderation' },
    expectedResult: 'PERMISSION_DENIED',
  },
];
