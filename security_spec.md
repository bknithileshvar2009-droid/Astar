# Elite Study Marathon - Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Private Community Gate**: Only the owner (`kmmbabu@gmail.com` with `email_verified == true` or registered in `/admins/{uid}`) and approved members (`/members/{uid}` where `status == 'approved'`) may read or write shared community collections (`config`, `timetable_sessions`, `timetable_history`, `daily_reviews`, `point_transactions`, `activity_feed`, `quotes`, `announcements`).
2. **PII Isolation**: User email addresses are isolated in `/users_private/{uid}` and never exposed in `/members/{uid}`. Only the document owner (`request.auth.uid == uid`) or the Owner Admin can read `/users_private/{uid}`.
3. **Self-Role Escalation Prevention**: A non-owner user registering in `/members/{uid}` can only create a profile with `role == 'member'` and `status == 'pending'`, and must reference an existing invitation code. Only the Owner Admin can set `role == 'owner'` or transition `status` to `'approved'`, `'suspended'`, or `'rejected'`.
4. **Immutable Daily Review Integrity**: Once a member creates a daily review at `/daily_reviews/{reviewId}`, no other member can edit or overwrite it. Only the Owner Admin can moderate `flaggedByAdmin` or `pointsAwarded`.
5. **Strict Temporal & Schema Integrity**: Every `create` requires `createdAt == request.time`, every `update` requires `updatedAt == request.time`, and every collection enforces strict `hasAll` / `hasOnly` field allowlists and string/list `.size()` boundaries.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Payload 1 (Self-Approved Registration Escalation)**: Non-owner creates `/members/{uid}` with `{ role: "owner", status: "approved" }`. Expected: `PERMISSION_DENIED`.
2. **Payload 2 (Shadow Field Injection on Member Profile)**: Member updates `/members/{uid}` with `{ isSuperAdmin: true }`. Expected: `PERMISSION_DENIED`.
3. **Payload 3 (Unverified Email Spoof)**: Attacker with `email: "kmmbabu@gmail.com"` and `email_verified: false` attempts to modify `/config/marathon`. Expected: `PERMISSION_DENIED`.
4. **Payload 4 (PII Leak Across Members)**: Approved member `user_b` attempts `get(/users_private/user_a)`. Expected: `PERMISSION_DENIED`.
5. **Payload 5 (Outsider Timetable Read)**: Pending/unapproved user attempts `list(/timetable_sessions)`. Expected: `PERMISSION_DENIED`.
6. **Payload 6 (Foreign Daily Review Tampering)**: Member `user_b` attempts to update `user_a`'s `/daily_reviews/user_a_2026-12-07`. Expected: `PERMISSION_DENIED`.
7. **Payload 7 (Fake Timestamp Forgery)**: Approved member creates `/daily_reviews/rev_1` with a past client timestamp instead of `request.time`. Expected: `PERMISSION_DENIED`.
8. **Payload 8 (Denial-of-Wallet String Bomb)**: Member creates `/timetable_sessions/s_1` with a 50,000-character `description`. Expected: `PERMISSION_DENIED`.
9. **Payload 9 (ID Poisoning Attack)**: User attempts to create `/personal_goals/invalid$id!with@spaces`. Expected: `PERMISSION_DENIED`.
10. **Payload 10 (Unbounded Array Injection)**: Member submits `/daily_reviews/rev_1` with 50 elements in `subjectsStudied` (limit is 10). Expected: `PERMISSION_DENIED`.
11. **Payload 11 (Unauthorized Point Minting)**: Member attempts to create a `/point_transactions` record with `points: 999999` (max per transaction is bounded) or for another user's `uid`. Expected: `PERMISSION_DENIED`.
12. **Payload 12 (Self-Publishing Unapproved Quote)**: Non-owner member creates `/quotes/q_1` with `status: "approved"` directly. Expected: `PERMISSION_DENIED`.
