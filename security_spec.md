# VibeDock Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. Every document under `/users/{userId}/projects/{projectId}` and `/users/{userId}/logs/{logId}` strictly belongs to `userId == request.auth.uid`, with verified email (`request.auth.token.email_verified == true`).
2. `ownerId` MUST strictly equal `userId` and `request.auth.uid` on create, and is immutable on update.
3. `createdAt` MUST equal `request.time` on create and remain immutable on update. `updatedAt` MUST equal `request.time` on create and update.
4. No arbitrary/shadow fields are allowed (`keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` per action on update).
5. All string fields enforce explicit `.size()` bounds synchronized verbatim with `firebase-blueprint.json`, and `port` strictly matches `^$|^[0-9]{1,5}$`.
6. Every single-document path variable (`userId`, `projectId`, `logId`) is guarded by `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
7. Activity logs are strictly append-only (updates forbidden; only owner may create, read, or delete their own logs).
8. `allow list` explicitly evaluates `resource.data.ownerId == request.auth.uid && userId == request.auth.uid` so queries can never bypass owner isolation.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /users/alice/projects/p1` with `auth == null`.
2. **Cross-Tenant Read**: User `bob` attempts `GET /users/alice/projects/p1`.
3. **Unverified Email Write**: User `alice` (`email_verified: false`) attempts `CREATE /users/alice/projects/p1`.
4. **Identity Spoofing on Create**: User `alice` creates `/users/alice/projects/p1` with `{ ownerId: "bob", ... }`.
5. **Shadow Field Injection on Create**: User `alice` creates project with extra key `isAdmin: true`.
6. **ID Poisoning**: User `alice` creates `/users/alice/projects/bad$id..1500chars`.
7. **Timestamp Forgery on Create**: User `alice` creates project with client backdated `createdAt: Timestamp(2020-01-01)`.
8. **Immutable Owner Tampering on Update**: User `alice` updates `/users/alice/projects/p1` changing `ownerId` or `createdAt`.
9. **Value Poisoning on Update**: User `alice` updates `status` to `"hacked_state"` or `name` to a 500-char string.
10. **Shadow Update**: User `alice` updates `status` along with unlisted ghost field `role: "superadmin"`.
11. **Log Tampering**: User `alice` attempts `UPDATE /users/alice/logs/l1` to rewrite audit trail.
12. **Cross-Tenant List Scraping**: User `bob` attempts `LIST /users/alice/projects` without matching ownership.
