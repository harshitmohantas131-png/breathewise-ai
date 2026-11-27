# BreatheWiseAI — Security Specification & Threat Model

**Project:** BreatheWiseAI (*Breathe smarter. Live cleaner.*)  
**Hackathon:** Google Prompt Wars Virtual Hackathon 2026 — Challenge 6  
**Document Version:** 2.1.0 (Level 8.0.3 Final Integrity Verification)  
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

### 2.1 Password Hashing Work Factor & ASVS 5.0 Compliance
Passwords are never stored in plaintext. BreatheWiseAI enforces salted PBKDF2 with HMAC-SHA-256 adhering strictly to OWASP Password Storage Guidelines and OWASP ASVS 5.0:
- **Work Factor (Iterations):** **600,000 iterations** by default (OWASP recommended baseline for PBKDF2-HMAC-SHA256).
- **Production Floor Invariant:** In production (`NODE_ENV === "production"`), the iteration count cannot be weakened below 600,000 via configuration; any value below 600,000 is automatically elevated to `MIN_PRODUCTION_ITERATIONS = 600000`.
- **Salt Generation:** 32 bytes (256 bits) of cryptographically secure pseudorandom entropy generated via `node:crypto.randomBytes(32)` per user.
- **Key Derivation Length:** 64 bytes (512 bits).
- **Stored Format:** Self-describing format `pbkdf2:sha256:<iterations>:<hashHex>` embedding the algorithm and work factor.

### 2.2 Transparent Rehash-on-Success Migration
To support zero-downtime upgrades and backwards compatibility:
- The system verifies legacy hashes created during earlier development milestones (210,000 iterations from Level 8.0.1 and 10,000 iterations from early Level 8.0).
- `needsRehash(storedHash)` evaluates whether the stored hash lacks the modern prefix or uses an iteration count below `getTargetIterations()`.
- Upon successful authentication, the server transparently recalculates the password hash using 600,000 iterations and a fresh 256-bit salt, updating the database atomically without requiring user password resets.

### 2.3 Constant-Time Password Verification
Verification is executed using `crypto.timingSafeEqual` to eliminate timing side-channel attacks. To prevent unhandled runtime exceptions (`TypeError: Input buffers must have the same length`), the implementation validates buffer lengths before invocation:
```typescript
const bufA = Buffer.from(computedHex, "utf8");
const bufB = Buffer.from(expectedHex, "utf8");
if (bufA.length !== bufB.length) return false;
return crypto.timingSafeEqual(bufA, bufB);
```
Malformed, truncated, or unknown hash prefixes (e.g. invalid salts or unsupported algorithms) return `false` safely without throwing unhandled exceptions.

### 2.4 Account Enumeration Timing Mitigation
When an authentication request targets an email address that does not exist in the database, the server executes a dummy PBKDF2 computation (600,000 iterations against a random 32-byte salt) before returning `401 INVALID_CREDENTIALS`. This eliminates timing discrepancies that could otherwise allow attackers to enumerate valid community accounts.

### 2.5 Cryptographic Session Tokens & Session Lifecycle
- **Token Entropy:** 32 bytes (256 bits) generated via `node:crypto.randomBytes(32)`.
- **Token Storage:** Tokens are hashed with SHA-256 prior to insertion into the `sessions` table (`token_hash`). Raw tokens are never stored at rest.
- **Session Rotation:** Upon login, any existing active session associated with the client's prior cookie or authorization header is invalidated (`destroySession`) before the new session is generated.
- **Cookie Security:** Delivered via `breathewise_session` cookie:
  - `HttpOnly: true` (inaccessible to client JavaScript).
  - `Secure: true` (enforced when `NODE_ENV === "production"`).
  - `SameSite: "lax"` (mitigating cross-site request forgery).
  - `Path: "/"` with explicit 24-hour expiration (`maxAge: 86400`).
- **Session Revocation:**
  - Standard logout (`POST /api/auth/logout`) deletes the session token from the database.
  - Credential updates or security incidents trigger `revokeAllUserSessions(userId)`, invalidating all active sessions across all devices.

---

## 3. Demo Authentication Isolation in Production

For developer and evaluator convenience, BreatheWiseAI includes verifiable demo communities and 1-click persona switchers in local development environments (`owner`, `organizer`, `contributor`, `viewer`).

In production environments (`NODE_ENV === "production"`):
- The 1-click persona switcher (`demoPersona` field) is strictly disabled and rejected with `403 DEMO_MODE_DISABLED`.
- Default seeded credentials matching `@breathewise.demo` accounts or flagged with `is_demo = 1` are strictly blocked from authentication and rejected with `403 DEMO_CREDENTIALS_BLOCKED`.
- Production demonstration mode can only be enabled if the operator explicitly sets the environment variable `ALLOW_DEMO_AUTH="true"`.

---

## 4. Role-Based Access Control (RBAC) & Community Isolation

Authorization operates on a strict least-privilege role hierarchy per community:
`owner (4) > organizer (3) > contributor (2) > viewer (1)`.

### 4.1 Authorization & Privacy Policy by Endpoint

| Resource / Endpoint | Method | Public / Private | Minimum Role | Security Guards & Constraints |
| :--- | :---: | :---: | :---: | :--- |
| `GET /api/community/campaigns` | GET | Dual | Public/Member | Unauthenticated callers only receive `isPublic === true` campaigns; private campaigns are strictly suppressed. Authenticated cross-community queries require verified membership. |
| `GET /api/community/campaigns/[id]` | GET | Dual | Public/Member | Public campaigns are viewable by anyone. Private campaigns (`isPublic === false`) strictly require authentication (401) and community membership (403 `CROSS_COMMUNITY_DENIED`). |
| `PATCH /api/community/campaigns/[id]` | PATCH | Private | `organizer` | Requires active membership in campaign community. Rejects body `id` substitution with 400 `RESOURCE_ID_MISMATCH`. Enforces finite-state lifecycle. |
| `DELETE /api/community/campaigns/[id]` | DELETE | Private | `owner` | Requires owner role in campaign community. Forbidden with 403 `CAMPAIGN_DELETE_FORBIDDEN` if participation records exist. |
| `GET /api/community/campaigns/[id]/activities` | GET | Dual | Public/Member | Public campaigns expose public activity lists. Private campaigns require authentication (401) and verified community membership (403). |
| `POST /api/community/campaigns/[id]/activities` | POST | Private | `organizer` | Requires organizer/owner role. Rejects body `campaignId` mismatch with 400 `RESOURCE_ID_MISMATCH`. |
| `GET /api/community/activities/[id]` | GET | Dual | Public/Member | Looks up parent campaign. If campaign is private, requires authentication (401) and community membership (403). |
| `PATCH /api/community/activities/[id]` | PATCH | Private | `organizer` | Requires organizer/owner role. Rejects activity ID or campaign ID substitution with 400 `RESOURCE_ID_MISMATCH`. Enforces lifecycle transitions. |
| `DELETE /api/community/activities/[id]` | DELETE | Private | `owner` | Requires owner role. Forbidden with 403 `ACTIVITY_DELETE_FORBIDDEN` if participation records exist. |
| `GET /api/community/analytics/[id]` | GET | Dual | Public/Member | Public campaign analytics are viewable publicly. Private campaign analytics require authentication (401) and verified community membership (403). |
| `GET /api/community/participation` | GET | Private | `viewer` | Strictly requires authentication (401) and community membership (403). Regular members can only view own records; viewing another member's logs (`?userId=`) requires `organizer` or `owner` role. |
| `POST /api/community/participation` | POST | Private | `contributor` | Requires contributor role. Rejects `independently_verified` forging. Verifies activity belongs to campaign (400 `RESOURCE_ID_MISMATCH`). Prevents duplicate same-day submissions via atomic immediate transactions. |
| `PATCH /api/community/participation/[id]` | PATCH | Private | Contributor | Rejects ID substitution (400). Restricted to original contributor or community organizer/owner. Appends auditable correction chain (`is_correction: 1`). |
| `DELETE /api/community/participation/[id]` | DELETE | Private | Contributor | Restricted to original contributor (privacy withdrawal) or community organizer/owner. |
| `POST /api/community/memberships` | POST | Private | `owner` | Restricted strictly to community owner. Prevents privilege escalation. |

---

## 5. Participation Privacy & Ledger Integrity

### 5.1 Privacy Guarantees
Voluntary community contributions (`/api/community/participation`) are strictly confidential to the community:
- Unauthenticated requests are rejected with `401 UNAUTHORIZED`.
- Authenticated users without membership in the community are rejected with `403 CROSS_COMMUNITY_DENIED`.
- Regular contributors and viewers can only query their own records (`userId === session.userId`). Requests attempting to inspect another member's logs (`?userId=<other>`) are rejected with `403 FORBIDDEN` unless the caller is a community `organizer` or `owner`.

### 5.2 Verification Tampering Prevention
Clients cannot self-assign certified environmental verification.
- Valid client statuses: `self_reported` or `organizer_recorded`.
- Any submission specifying `independently_verified` is rejected with `400 FORGED_VERIFICATION_STATUS`. Independent verification requires third-party institutional audits and cannot be forged by clients.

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

### 6.1 CSRF Origin Verification & Host Header Protection
All state-changing HTTP requests (`POST`, `PUT`, `PATCH`, `DELETE`) pass through `validateCsrfOrigin`.
- **Trusted Host Resolution:** The application validates `Host` headers and prevents Host Header Poisoning. Untrusted `X-Forwarded-Host` headers are rejected unless `TRUST_PROXY === "true"` or the host matches `ALLOWED_HOSTS`.
- **Origin & Referer Validation:** Verifies that incoming `Origin` or `Referer` headers match the resolved trusted host. Mismatched hosts are rejected with `403 CSRF_ORIGIN_MISMATCH`.
- **Absent Headers Behavior:** In browser environments, state-changing requests carry `Origin` or `Referer`. In production (`NODE_ENV === "production"`) or when `STRICT_CSRF === "true"`, cookie-authenticated browser requests lacking both `Origin` and `Referer` are rejected to prevent header-stripping CSRF attacks.
- **Machine-to-Machine Exemption:** Requests bearing `Authorization: Bearer <token>` are exempt from ambient cookie CSRF checks.

### 6.2 Rate Limiting & Multi-Instance Limitations
In-memory token-bucket rate limiters defend against brute force and resource exhaustion:
- `/api/auth/login`: 10 requests / minute per client IP (`authRateLimiter`).
- `/api/community/action-plan`: 20 requests / minute per client IP.
- `/api/community/air-quality`: 30 requests / minute per client IP.
- `/api/community/campaigns`: 30 requests / minute per client IP.
- `/api/sustainable-impact`: 15 requests / minute per client IP.
- Rate-limited requests receive `429 RATE_LIMITED` with standard `Retry-After: 60` headers.

> [!WARNING]
> **Multi-Instance Scaling Limitation:** The built-in rate limiter is scoped exclusively to the active Node.js runtime process in memory. When horizontally scaled across multiple containers, pods, or serverless functions, state is not shared between instances. For production enterprise deployments with multiple compute nodes, replace the in-memory store with an external distributed key-value store (e.g. Redis / Upstash) with atomic sliding-window scripts.

### 6.3 Payload Size Bounds
All JSON POST/PATCH endpoints enforce a strict 32 KB body limit (`MAX_PAYLOAD_BYTES = 32768`). Requests exceeding this limit are aborted with `413 PAYLOAD_TOO_LARGE`.

---

## 7. Database Durability, Online Backup & Disaster Recovery

### 7.1 SQLite Engine Architecture
- **Engine Selection:** Node.js native `node:sqlite` (`DatabaseSync`) operating with Write-Ahead Logging (`PRAGMA journal_mode = WAL;`), strict foreign-key enforcement (`PRAGMA foreign_keys = ON;`), and busy timeout (`PRAGMA busy_timeout = 5000;`).
- **Transaction Safety:** Multi-record operations execute inside `BEGIN IMMEDIATE TRANSACTION` with automatic retry loops on `SQLITE_BUSY`.

### 7.2 Concurrency-Safe Online Backup via `VACUUM INTO`
Ordinary file copying of SQLite files under active WAL journaling risks torn pages and corrupted headers. BreatheWiseAI implements native online backups via SQLite's official `VACUUM INTO` command:
1. **Online Snapshotting:** `VACUUM INTO '<destination>.tmp.<timestamp>'` creates a consistent, quiescent database snapshot under an internal read lock. Active WAL writers can continue concurrently without corrupting the backup.
2. **Integrity Pre-Verification:** Before the snapshot is promoted, a separate database connection opens the staging file and verifies:
   - `PRAGMA integrity_check;` $\rightarrow$ must return `ok`.
   - `PRAGMA foreign_key_check;` $\rightarrow$ must return 0 violations.
3. **Atomic Promotion:** The staging file is atomically renamed (`fs.renameSync`) to the destination backup path.
4. **Failure Cleanup:** If an error occurs at any point during backup creation, the temporary staging file is automatically unlinked.

### 7.3 Database Restoration & Rollback Integrity (`restoreDatabase`)
To guarantee database recovery without risk of data loss or contamination:
1. **Pre-verification:** Validates backup existence, non-zero file size, and runs `PRAGMA integrity_check` and `PRAGMA foreign_key_check` on an isolated test connection. Empty or corrupted backups are rejected immediately before touching active storage.
2. **Safe Connection Teardown & WAL Checkpointing:** Checkpoints pending WAL pages (`PRAGMA wal_checkpoint(TRUNCATE);`) and cleanly closes active SQLite connections.
3. **Staging & Original Preservation:** 
   - Copies backup to a temporary staging file (`<dbPath>.restore_stage.<timestamp>`) and pre-verifies its integrity.
   - Preserves existing database files by renaming to rollback files (`<dbPath>.orig.<timestamp>`, `.orig-wal`, `.orig-shm`).
4. **Stale Sidecar Elimination:** Explicitly removes any lingering or orphaned `<dbPath>-wal` and `<dbPath>-shm` companion files before opening the restored database, preventing stale write-ahead log pages from contaminating the restored snapshot.
5. **Atomic Promotion & Post-Open Verification:**
   - Promotes the verified staging file to `<dbPath>`.
   - Opens the new connection, re-enforcing all SQLite pragmas (`PRAGMA foreign_keys = ON;`, `PRAGMA busy_timeout = 5000;`, `PRAGMA journal_mode = WAL;`, `PRAGMA synchronous = NORMAL;`).
   - Executes post-open `PRAGMA integrity_check;` and `PRAGMA foreign_key_check;`.
6. **Automatic Rollback on Failure:**
   - If any restoration or post-verification step throws an error, the engine automatically rolls back by cleaning up failed staging artifacts, recovering the preserved `<dbPath>.orig.<timestamp>` and companion sidecars, and reopening the original database.
   - **Guaranteed Invariant:** A failed restoration attempt will NEVER destroy or corrupt the live database.

---

## 8. Authoritative API Route Inventory

BreatheWiseAI maintains exactly **26 API routes**. Every route explicitly declares `export const runtime = "nodejs"` and `export const dynamic = "force-dynamic"` to guarantee compatibility with Node.js native runtime features.

### 8.1 Direct SQLite Access Routes (17 routes)
1. `/api/auth/login` (`users`, `sessions`, `community_memberships`)
2. `/api/auth/logout` (`sessions`)
3. `/api/auth/me` (`sessions`, `users`, `community_memberships`)
4. `/api/community/memberships` (`community_memberships`, `users`)
5. `/api/community/campaigns` (`campaigns`, `sessions`)
6. `/api/community/campaigns/[campaignId]` (`campaigns`, `sessions`)
7. `/api/community/campaigns/[campaignId]/activities` (`activities`, `campaigns`, `sessions`)
8. `/api/community/activities/[activityId]` (`activities`, `campaigns`, `sessions`)
9. `/api/community/analytics/[campaignId]` (`campaigns`, `participations`, `activities`, `sessions`)
10. `/api/community/participation` (`participations`, `campaigns`, `activities`, `sessions`)
11. `/api/community/participation/[recordId]` (`participations`, `campaigns`, `sessions`)
12. `/api/community/interventions` (`community_interventions`, `sessions`, `communities`)
13. `/api/community/interventions/[interventionId]` (`community_interventions`, `sessions`, `communities`)
14. `/api/community/interventions/[interventionId]/observations` (`environmental_observations`, `community_interventions`, `sessions`)
15. `/api/community/observations/[observationId]` (`environmental_observations`, `sessions`, `audit_logs`)
16. `/api/community/interventions/[interventionId]/outcomes` (`intervention_outcome_assessments`, `community_interventions`, `sessions`)
17. `/api/community/interventions/[interventionId]/evaluate` (`intervention_outcome_assessments`, `environmental_observations`, `community_interventions`, `sessions`)

### 8.2 Community Non-SQLite Routes (2 routes)
18. `/api/community/air-quality` (OpenWeather provider, location resolver, in-memory cache)
19. `/api/community/action-plan` (Google Gemini AI, deterministic action library)

### 8.3 Core Application Routes (7 routes)
20. `/api/air-quality/current` (OpenWeather real-time telemetry)
21. `/api/air-quality/forecast` (OpenWeather forecast telemetry)
22. `/api/assistant/chat` (Google Gemini assistant)
23. `/api/daily-routine` (Routine optimization engine)
24. `/api/health` (Health and environment status)
25. `/api/indoor-air` (Ventilation decision engine)
26. `/api/sustainable-impact` (Emission factor calculation engine)

---

## 9. Level 9.0 Role-Based Access Control (RBAC) & Integrity Matrix

| Endpoint | Method | Owner | Organizer | Contributor | Viewer | Unauthenticated | Guardrails & Data Integrity |
|---|---|:---:|:---:|:---:|:---:|:---:|---|
| `/api/community/interventions` | GET | Allowed | Allowed | Allowed | Allowed | Denied (401) | Community membership check; cross-community isolation (403 `CROSS_COMMUNITY_DENIED`) |
| `/api/community/interventions` | POST | Allowed | Allowed | Denied (403) | Denied (403) | Denied (401) | Zod schema validation; CSRF verification; 32KB payload check; Campaign-community isolation (400 `RESOURCE_ID_MISMATCH`) |
| `/api/community/interventions/[id]` | GET | Allowed | Allowed | Allowed | Allowed | Denied (401) | 404 for missing IDs; cross-community isolation |
| `/api/community/interventions/[id]` | PATCH | Allowed | Allowed | Denied (403) | Denied (403) | Denied (401) | Audit logging with actor ID; status transition constraints |
| `/api/community/interventions/[id]` | DELETE | Allowed | Denied (403) | Denied (403) | Denied (403) | Denied (401) | **Deletion Safeguard:** Rejects deletion if observations exist (400 `INTERVENTION_DELETE_FORBIDDEN`) |
| `/api/community/interventions/[id]/observations` | GET | Allowed | Allowed | Allowed | Allowed | Denied (401) | Filterable by period type and pollutant |
| `/api/community/interventions/[id]/observations` | POST | Allowed | Allowed | Allowed | Denied (403) | Denied (401) | Viewer role is read-only; records actor ID; CSRF validation; Body-path ID matching (400 `RESOURCE_ID_MISMATCH`); Rejects forged 'independently_verified' (400 `FORGED_VERIFICATION_STATUS`); Persists `calibrationState` |
| `/api/community/observations/[id]` | PATCH | Allowed | Allowed | Owner Only* | Denied (403) | Denied (401) | **Correction Audit Trail:** Contributor can only correct own observations; creates immutable correction record pointing to original; Preserves `calibrationState` |
| `/api/community/interventions/[id]/outcomes` | GET | Allowed | Allowed | Allowed | Allowed | Denied (401) | Returns chronological evaluations and deterministic recommendations |
| `/api/community/interventions/[id]/evaluate` | POST | Allowed | Allowed | Denied (403) | Denied (403) | Denied (401) | Runs strict comparability checks (methodology cross-period matching, calibration-state compatibility, data freshness rejection of stale telemetry, multi-dimensional duplicate defense `timestamp|provider|geo|pollutant|interval`, single-location consistency, timestamps); suppresses ordinal index percentage deltas; requires non-causality disclaimer |

---

## 10. Level 10.0 Predictive Air Quality & Risk Intelligence Security & RBAC

Level 10.0 establishes 5 new API routes under `/api/predictive/*`. All endpoints execute exclusively under the Node.js runtime (`export const runtime = "nodejs"`), enforce dynamic rendering (`export const dynamic = "force-dynamic"`), enforce 32 KB request payload limits, and apply token-bucket rate limiting (30 requests/minute per client IP).

### 10.1 Predictive Endpoints Authorization Matrix

| Endpoint | Method | Public / Private | Required Role | Security Guards & Constraints |
| :--- | :---: | :---: | :---: | :--- |
| `POST /api/predictive/forecasts` | POST | Private | Authenticated User | Requires valid authentication session (`breathewise_session` cookie or `Authorization: Bearer`). Validates CSRF origin/referer on cookie-authenticated requests. Enforces 32KB body limit. Rejects invalid schemas with 400. Stores deterministic forecast snapshots. |
| `GET /api/predictive/forecasts` | GET | Dual | Public/Authenticated | Queries persisted forecasts by `locationId` and `horizon`. Unauthenticated access is allowed for public community transparency, while rate limiting prevents scraping abuse. |
| `GET /api/predictive/history` | GET | Dual | Public/Authenticated | Queries historical forecast runs and risk assessments. Returns immutable snapshots ensuring complete reproducible provenance. |
| `GET /api/predictive/trends` | GET | Dual | Public/Authenticated | Evaluates real-time observations and computes statistical slope, volatility CV, and trend classification without persisting state. |
| `GET /api/predictive/risk-assessments` | GET | Dual | Public/Authenticated | Queries active risk assessments by `locationId` and `level`. Discloses non-emergency precautionary notices. |
| `GET /api/predictive/recommendations` | GET | Dual | Public/Authenticated | Generates deterministic preparedness guidance across 4 categories (`routine_adjustment`, `indoor_air_safeguard`, `community_vigilance`, `sensitive_group_precaution`). |
| `GET /api/predictive/backtest` | GET | Dual | Public/Authenticated | Reconstructs historical forecast windows without future-data leakage; computes MAE/RMSE metrics only when paired samples >= 3; discloses sample counts. |

### 10.2 Defense-in-Depth & Provenance Immutability
1. **CSRF & Origin Verification:** `POST /api/predictive/forecasts` strictly validates incoming `Origin` or `Referer` against the server's trusted host configuration.
2. **Payload Size Guard:** All incoming POST payloads are strictly restricted to 32 KB, rejecting oversized attacks with `413 PAYLOAD_TOO_LARGE`.
3. **Historical Snapshot Immutability:** Generated forecasts and risk assessments store complete snapshots of the input telemetry and model parameters at evaluation time. Stored records are append-only; update and delete operations are prohibited to ensure tamper-evident scientific provenance.
4. **Statutory Advisory Disclaimer:** All predictive outputs carry mandatory disclosures that near-term estimates and risk levels represent statistical projections based on available telemetry and do NOT replace official statutory government alerts (such as CAQM GRAP directives).

---

## 11. Deployment Storage Guarantees

### 11.1 Single-Node Persistent Deployments (Fully Supported)
- **Target Environments:** Dedicated Linux/Windows virtual machines (Google Compute Engine, AWS EC2), persistent Docker containers, or container platforms with persistent network storage (Google Cloud Run with mounted persistent volume / persistent disk).
- **Persistence Guarantee:** Relational records survive process restarts, container redeployments, and host reboots. SQLite WAL mode ensures full ACID transaction compliance.

### 9.2 Ephemeral Serverless Platforms (Architectural Limitations)
- **Target Environments:** Vercel Serverless Functions, AWS Lambda without EFS, Cloudflare Workers.
- **Storage Limitation:** Standard serverless functions allocate ephemeral, isolated filesystems discarded upon container teardown. Local SQLite database modifications do NOT persist across cold starts or sync across concurrent lambda instances.
- **Production Recommendation:** For production multi-tenant deployments on Vercel or multi-region serverless infrastructure, the application repository layer must be connected to a managed distributed relational database (e.g. managed PostgreSQL via Neon/Supabase, or distributed LibSQL via Turso) before claiming persistent multi-instance production readiness.
