# BreatheWiseAI — Security Specification & Threat Model

**Project:** BreatheWiseAI (*Breathe smarter. Live cleaner.*)  
**Hackathon:** Google Prompt Wars Virtual Hackathon 2026 — Challenge 6  
**Document Version:** 1.0.0 (Level 8.0.1 Production Audit)  
**Classification:** Public Security Architecture & Threat Model

---

## 1. Security Overview & Threat Model

BreatheWiseAI handles community environmental coordination, personal exposure reduction routines, and aggregated sustainability metrics. Although the platform does not store financial or government-classified identifiers, protecting community participant privacy, credential confidentiality, and environmental data integrity is paramount.

### Core Assets & Protection Goals
1. **User Credentials & Identity:** Confidentiality of passwords, sessions, and persona identities.
2. **Community Data Isolation:** Multi-tenant boundaries preventing unauthorized access between separate resident welfare associations (RWAs), schools, or neighborhood collectives.
3. **Participation Privacy:** Voluntary participation logs must never be publicly scraped or exposed to unauthorized parties. Members have a right to privacy regarding their daily commute and household routines.
4. **Data Integrity & Non-Repudiation:** Preventing forged community impact claims, race-condition duplicate submissions, and unverified carbon credit self-certification.
5. **System Availability:** Resilience against denial-of-service, brute-force credential stuffing, and resource exhaustion.

---

## 2. Authentication & Credential Storage

### 2.1 Password Hashing Work Factor
Passwords are never stored in plaintext. BreatheWiseAI enforces salted PBKDF2 with HMAC-SHA-256 adhering to OWASP and NIST SP 800-63B guidelines:
- **Work Factor (Iterations):** 210,000 iterations (configurable via `PBKDF2_ITERATIONS` environment variable).
- **Salt Generation:** 32 bytes (256 bits) of cryptographically secure pseudorandom entropy generated via `node:crypto.randomBytes(32)` per user.
- **Key Derivation Length:** 64 bytes (512 bits).
- **Storage Format:** Standard delimited format `pbkdf2:sha256:<iterations>:<saltHex>:<hashHex>`.

### 2.2 Constant-Time Password Verification
Verification is executed using `crypto.timingSafeEqual` to eliminate timing side-channel attacks. To prevent unhandled runtime exceptions (`TypeError: Input buffers must have the same length`), the implementation validates buffer lengths before invocation:
```typescript
const inputBuffer = Buffer.from(derivedHashHex, "hex");
const storedBuffer = Buffer.from(storedHashHex, "hex");

if (inputBuffer.length !== storedBuffer.length) {
  return false;
}

return timingSafeEqual(inputBuffer, storedBuffer);
```

### 2.3 Account Enumeration Timing Mitigation
When an authentication request targets an email address that does not exist in the database, the server executes a dummy PBKDF2 computation using the identical work factor (210,000 iterations) against a random 32-byte salt before returning `401 INVALID_CREDENTIALS`. This eliminates timing discrepancies that could otherwise allow attackers to enumerate valid community accounts.

### 2.4 Cryptographic Session Tokens
- **Token Entropy:** 32 bytes (256 bits) generated via `node:crypto.randomBytes(32)`.
- **Token Storage:** Tokens are hashed with SHA-256 prior to insertion into the `sessions` table. Raw tokens are never stored at rest.
- **Cookie Security:** Delivered via `breathewise_session` cookie:
  - `HttpOnly: true` (inaccessible to client JavaScript).
  - `Secure: true` (enforced when `NODE_ENV === "production"`).
  - `SameSite: "lax"` (mitigating cross-site request forgery).
  - `Path: "/"` with explicit 24-hour expiration (`maxAge: 86400`).
- **Session Revocation:** Users can terminate sessions via `/api/auth/logout`. In the event of account compromise, `revokeAllUserSessions(userId)` revokes all active database sessions for that user.

---

## 3. Demo Authentication Isolation in Production

For developer and evaluator convenience, BreatheWiseAI includes verifiable demo communities and 1-click persona switchers in local development environments (`owner`, `organizer`, `contributor`, `viewer`).

In production environments (`NODE_ENV === "production"`):
- The 1-click persona switcher (`demoPersona` field) is strictly disabled and rejected with `403 DEMO_MODE_DISABLED`.
- Default seeded credentials matching `@breathewise.demo` accounts or flagged with `is_demo = 1` are strictly blocked from authentication and rejected with `403 DEMO_CREDENTIALS_BLOCKED`.
- Production demonstration mode can only be enabled if the operator explicitly sets the environment variable `ALLOW_DEMO_AUTH="true"`.

---

## 4. Role-Based Access Control (RBAC) Matrix

Authorization operates on a strict least-privilege role hierarchy per community:
`owner (4) > organizer (3) > contributor (2) > viewer (1)`.

| Resource / Endpoint | Method | Minimum Role Required | Scope / Constraints |
| :--- | :---: | :---: | :--- |
| `/api/community/memberships` | POST | `owner` | Can only assign roles within owned communities |
| `/api/community/campaigns` | POST | `organizer` | Requires active membership in target community |
| `/api/community/campaigns/[id]` | PATCH | `organizer` | Cannot modify campaigns from other communities |
| `/api/community/campaigns/[id]` | DELETE | `owner` | Forbidden if participation records exist |
| `/api/community/campaigns/[id]/activities` | POST | `organizer` | Must belong to active campaign |
| `/api/community/activities/[id]` | PATCH | `organizer` | Enforces valid lifecycle state transitions |
| `/api/community/activities/[id]` | DELETE | `owner` | Forbidden if participation records exist |
| `/api/community/participation` | POST | `contributor` | Cannot self-assign `independently_verified` |
| `/api/community/participation` | GET | `viewer` | Contributors/viewers view own logs; organizers view community |
| `/api/community/participation/[id]` | PATCH | `contributor` | Original contributor or organizer/owner |
| `/api/community/participation/[id]` | DELETE | `contributor` | Original contributor (withdrawal) or organizer/owner |
| `/api/community/analytics/[id]` | GET | `viewer` | Private campaigns require authenticated membership |

---

## 5. Participation Privacy & Ledger Integrity

### 5.1 Privacy Guarantees
Voluntary community contributions (`/api/community/participation`) are strictly confidential to the community:
- Unauthenticated requests are rejected with `401 UNAUTHORIZED`.
- Authenticated users without membership in the community are rejected with `403 FORBIDDEN`.
- Regular contributors and viewers can only query their own records (`userId === session.userId`). Requests attempting to inspect another member's logs (`?userId=<other>`) are rejected with `403 FORBIDDEN` unless the caller is a community `organizer` or `owner`.

### 5.2 Verification Tampering Prevention
Clients cannot self-assign certified environmental verification.
- Valid client statuses: `self_reported` or `organizer_recorded`.
- Any submission specifying `independently_verified` is rejected with `403 UNAUTHORIZED_VERIFICATION_STATUS`. Independent verification requires third-party institutional audits and cannot be forged by clients.

### 5.3 Concurrency & Race Condition Elimination
To prevent double-counting through concurrent HTTP submissions:
1. All participation submissions execute inside `runInTransaction` with `BEGIN IMMEDIATE TRANSACTION`, acquiring an exclusive write lock prior to validation.
2. The SQLite schema enforces an engine-level partial unique index:
   ```sql
   CREATE UNIQUE INDEX IF NOT EXISTS idx_participations_daily_unique 
   ON participations(activity_id, user_id, contribution_type, substr(created_at, 1, 10))
   WHERE is_correction = 0;
   ```
3. Any concurrent attempt to record the same activity and contribution type for the same user on the same calendar day triggers a constraint violation and is rejected with `409 DUPLICATE_CONTRIBUTION_SUBMISSION`.

---

## 6. Network Security & Defense-in-Depth

### 6.1 CSRF Origin Verification
All state-changing HTTP requests (`POST`, `PUT`, `PATCH`, `DELETE`) pass through `validateCsrfOrigin`.
- Verifies that `Origin` or `Referer` headers match the server's `Host` or `X-Forwarded-Host`.
- Requests with mismatched or untrusted origins are rejected with `403 CSRF_ORIGIN_MISMATCH`.
- Machine-to-machine requests bearing `Authorization: Bearer <token>` are exempt from browser origin checks.

### 6.2 Rate Limiting
In-memory token-bucket rate limiters defend against brute force and resource exhaustion:
- `/api/auth/login`: 10 requests / minute per client IP (`authRateLimiter`).
- `/api/community/action-plan`: 20 requests / minute per client IP.
- `/api/community/air-quality`: 30 requests / minute per client IP.
- `/api/community/campaigns`: 30 requests / minute per client IP.
- `/api/sustainable-impact`: 15 requests / minute per client IP.
- Rate-limited requests receive `429 RATE_LIMITED` with standard `Retry-After: 60` headers.

### 6.3 Payload Size Bounds
All JSON POST/PATCH endpoints enforce a strict 32 KB body limit (`MAX_PAYLOAD_BYTES = 32768`). Requests exceeding this limit are aborted with `413 PAYLOAD_TOO_LARGE`.

---

## 7. Storage Guarantees & Deployment Architecture

### 7.1 Single-Node Persistent SQLite
When deployed on single-node virtual machines, dedicated instances, or container platforms with persistent volume mounts (Google Cloud Run with persistent disk, Docker volume mounts):
- SQLite operates with Write-Ahead Logging (`PRAGMA journal_mode = WAL;`) and `PRAGMA busy_timeout = 5000;`.
- Foreign key constraints are enforced on every connection (`PRAGMA foreign_keys = ON;`).
- Automated backups checkpoint the WAL (`PRAGMA wal_checkpoint(TRUNCATE);`) prior to snapshotting.

### 7.2 Multi-Node Serverless Caveat
In ephemeral serverless environments (standard Vercel Lambda, AWS Lambda without EFS), local disk state is ephemeral and not shared between instances. For production enterprise deployments requiring multi-region horizontal scaling, BreatheWiseAI's clean repository contracts allow seamless replacement of SQLite with managed PostgreSQL (Neon, Supabase) or distributed LibSQL (Turso).
