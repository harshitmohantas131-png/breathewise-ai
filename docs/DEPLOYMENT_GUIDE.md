# BreatheWiseAI — Production Deployment & Operational Reliability Guide

**Project:** BreatheWiseAI — *Breathe smarter. Live cleaner.*  
**Hackathon:** Google Prompt Wars Virtual Hackathon 2026 — Challenge 6  
**Document Version:** 1.0.0 (Level 11.0 Production Readiness)  
**Target Runtimes:** Node.js 18.x / 20.x LTS, Next.js 15 App Router, Docker / Persistent Container Runtimes, Linux / POSIX & Windows Server  

---

## 1. Operational Architecture & Deployment Philosophy

BreatheWiseAI is architected with a **defense-in-depth, graceful-degradation philosophy**:
1. **Zero Client Secret Leakage:** All third-party API keys (`GEMINI_API_KEY`, `OPENWEATHER_API_KEY`) and database handles remain strictly server-side. No API secret is ever exposed to client bundles via `NEXT_PUBLIC_` prefixes.
2. **Resilience Through Deterministic Fallbacks:** If external environmental providers or GenAI APIs experience outages, rate limits, or configuration omissions, the system degrades gracefully into certified deterministic heuristics rather than crashing.
3. **Dual-Tier Health Probing:** Container orchestrators (Kubernetes, Docker Swarm, Nomad) receive dedicated liveness (`/api/health?type=liveness`) and readiness (`/api/health?type=readiness`) signals to eliminate catastrophic container restart loops.
4. **End-to-End Distributed Tracing:** All incoming requests are correlated via cryptographically generated or client-propagated `x-correlation-id` headers, preserved through structured JSON logging and response payloads.
5. **Data Protection & PII Redaction:** Production logs are automatically sanitized to redact authorization headers, bearer tokens, API keys, passwords, user emails, and fine-grained geographical coordinates.

```
                               ┌──────────────────────────────────────────────────────────┐
                               │                    Edge / Reverse Proxy                  │
                               │        (Nginx / Caddy / Cloudflare / AWS ALB)            │
                               │  • TLS Termination                                       │
                               │  • Standard Security Headers (HSTS, CSP, X-Frame)        │
                               │  • Injects/Passes x-correlation-id & x-request-id        │
                               └────────────────────────────┬─────────────────────────────┘
                                                            │
                                                            ▼
                               ┌──────────────────────────────────────────────────────────┐
                               │              BreatheWiseAI Next.js Server               │
                               │                   (Node.js 20 LTS)                       │
                               │  • Rate Limiter (IPv4/IPv6 CIDR-aware, In-Memory/Redis)  │
                               │  • Request Size Enforcer (Strict 32KB JSON payload cap)  │
                               │  • CSRF Origin Validation (Same-Origin / Trusted Whitelist│
                               │  • Structured JSON Logger with Sensitive Data Redaction  │
                               └──────────────┬─────────────────────────────┬─────────────┘
                                              │                             │
                     ┌────────────────────────┴────────┐      ┌─────────────┴────────────┐
                     ▼                                 ▼      ▼                          ▼
       ┌───────────────────────────┐     ┌───────────────────────────┐     ┌───────────────────────────┐
       │     Google Gemini API     │     │      OpenWeather API      │     │      SQLite Database      │
       │  • Bounded Exponential   │     │  • Bounded Exponential   │     │  • WAL Mode (Write-Ahead) │
       │    Backoff with Jitter    │     │    Backoff with Jitter    │     │  • busy_timeout = 5000ms  │
       │  • Fast-fail 4xx abort    │     │  • 10-minute Server Cache │     │  • foreign_keys = ON      │
       │  • Deterministic fallback │     │  • Fallback heuristics    │     │  • Persistent Volume      │
       └───────────────────────────┘     └───────────────────────────┘     └───────────────────────────┘
```

---

## 2. Production Pre-Flight Checklist

Before deploying BreatheWiseAI to staging or production environments, verify every item below:

| Status | Verification Item | Production Requirement |
| :---: | :--- | :--- |
| [ ] | **Node.js Runtime** | Node.js 18.17.0+ or 20.x LTS installed and verified (`node -v`). |
| [ ] | **Environment Configuration** | `.env.production` provisioned with validated secrets; no default placeholders. |
| [ ] | **Database Persistence Mount** | SQLite database directory mounted on persistent block storage (EBS / persistent volume). |
| [ ] | **Database File Permissions** | Host process user has `chmod 600` or `chmod 644` read/write access to SQLite `.db`, `-wal`, and `-shm` files. |
| [ ] | **Security Headers** | Verified `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `HSTS` active. |
| [ ] | **Rate Limiting** | Reverse proxy configured to forward real client IP via `x-forwarded-for` or `cf-connecting-ip`. |
| [ ] | **Liveness Probe Configured** | Orchestrator liveness check points to `GET /api/health?type=liveness`. |
| [ ] | **Readiness Probe Configured** | Orchestrator readiness check points to `GET /api/health?type=readiness`. |
| [ ] | **Log Aggregation** | Centralized log shipper (Datadog, FluentBit, AWS CloudWatch) configured for newline-delimited JSON. |
| [ ] | **Automated Backups** | Daily cron configured to execute `VACUUM INTO` hot database backups. |
| [ ] | **Full Test Suite Clean** | `npm test` passes 100% across all 50+ test suites with 0 failures. |
| [ ] | **Build Verification** | `npm run build` exits with code `0` and generates production artifacts without warnings. |

---

## 3. Environment Variables & Secret Configuration

### 3.1 Variable Reference Matrix

| Variable Name | Required | Default / Fallback | Secret Level | Description & Operational Impact |
| :--- | :---: | :--- | :---: | :--- |
| `NODE_ENV` | Yes | `production` | Public | Sets Next.js runtime mode. Must be `production` for optimized assets, minification, and security enforcement. |
| `PORT` | No | `3000` | Public | Network port on which the Node.js server listens. |
| `HOSTNAME` | No | `0.0.0.0` | Public | Network binding address. Use `0.0.0.0` for Docker containers. |
| `GEMINI_API_KEY` | Optional* | None *(Deterministic)* | **High** | Google Gemini API secret. When unset or invalid, AI assistant and dynamic routine planning safely degrade to deterministic algorithmic models. |
| `OPENWEATHER_API_KEY` | Optional* | None *(Deterministic)* | **High** | OpenWeather OneCall 3.0 API secret. When unset or rate-limited, environmental telemetry falls back to cached or regional standard baselines. |
| `DATABASE_URL` | No | `./breathewise.db` | Medium | Filepath for SQLite persistence. In container deployments, must point to persistent volume mount (e.g. `/data/breathewise.db`). |
| `CSRF_ALLOWED_ORIGINS` | No | Same-Origin | Medium | Comma-separated list of allowed cross-origin domains for API POST/PUT requests (e.g. `https://breathewise.ai,https://app.breathewise.ai`). |
| `LOG_LEVEL` | No | `info` | Public | Logging verbosity: `debug`, `info`, `warn`, or `error`. Standard production setting is `info`. |

*\*Note on Optional Keys:* While the application runs without `GEMINI_API_KEY` and `OPENWEATHER_API_KEY` due to deterministic fallbacks, a production deployment delivering full feature fidelity requires valid keys for both.

### 3.2 Secret Management & Key Rotation

1. **Zero Secret Exposure in Client Bundles:**
   - Never prefix server secrets with `NEXT_PUBLIC_`.
   - Never import server-only modules (`@google/genai`, `better-sqlite3`, `crypto`) inside `"use client"` components.
2. **Key Rotation Procedure:**
   - **Gemini API Key:** Generate a new key in Google Cloud Console / Google AI Studio. Update the secret manager (e.g., AWS Secrets Manager, HashiCorp Vault, Kubernetes Secret). Trigger a zero-downtime rolling restart. Verify `/api/health?type=readiness` reports `providers.gemini.status === "configured"`. Revoke the old key.
   - **OpenWeather API Key:** OpenWeather keys require 10–30 minutes post-generation for upstream propagation. Deploy the new key only after verifying activation via `curl`.

---

## 4. Database Persistence & Deployment Architecture

### 4.1 Explicit Deployment Classification: Ephemeral Serverless vs Persistent Container Runtimes

> [!CAUTION]
> **Production Architecture Classification:**
> 1. **Ephemeral Serverless Runtimes (e.g., Default Vercel Serverless Functions, AWS Lambda, GCP Cloud Functions) are CLASSIFIED AS INCOMPATIBLE WITH PERSISTENT PRODUCTION WORKLOADS when using file-based SQLite.**
>    - The container filesystem is ephemeral, non-persistent, and read-only outside `/tmp`.
>    - Any SQLite database or WAL sidecar file written to `/tmp` is completely destroyed upon function termination, container cold start, or new deployment.
>    - Multiple concurrent serverless function instances cannot coordinate SQLite WAL file locks across distinct virtual container environments, resulting in lock starvation (`SQLITE_BUSY`), database corruption, and silent data loss.
> 2. **Single-Instance Persistent Container Hosting (e.g., Docker with persistent volume mount, AWS ECS with EBS, GCP Compute Engine, or Linux VPS) is the ONLY runtime certified for file-based SQLite persistence in production.**
> 3. **Production Migration Path for Multi-Instance or Serverless Deployments:**
>    - Transition to **managed PostgreSQL** (AWS RDS, Supabase, Neon) or **Turso libSQL distributed database** (`@libsql/client`).
>    - The repository layer (`campaignRepository`, `interventionRepository`, `predictiveRepository`) strictly encapsulates SQL access, allowing database driver substitution without modifying UI, API routes, or business domain logic.

### 4.2 Approved Production Hosting Patterns

#### Pattern A: Container with Persistent Volume Mount (Recommended for Production)
Deploy BreatheWiseAI as a long-lived Docker container on Kubernetes, AWS ECS, GCP Cloud Run (with Cloud Storage FUSE / Second Generation volume mount), or a Linux Virtual Server.

```dockerfile
# Multi-stage production Dockerfile
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV DATABASE_URL=/data/breathewise.db

# Create persistent storage mount directory
RUN mkdir -p /data && chown -R node:node /data

USER node
COPY --from=builder /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static

VOLUME ["/data"]
EXPOSE 3000
CMD ["node", "server.js"]
```

#### Pattern B: Serverless Migration with Managed libSQL / PostgreSQL
For purely serverless hosting on Vercel or AWS Lambda, SQLite can be transitioned seamlessly to **Turso libSQL** (`@libsql/client`) or managed PostgreSQL without altering application business logic:
- The BreatheWiseAI repository pattern (`campaignRepository`, `interventionRepository`, `predictiveRepository`) isolates all SQL execution.
- Connection strings can be pointed to a distributed SQLite replica (Turso) over HTTP/WebSocket.

### 4.3 SQLite Concurrency & PRAGMA Settings

BreatheWiseAI automatically initializes SQLite with high-concurrency production pragmas:
```sql
PRAGMA journal_mode = WAL;        -- Write-Ahead Logging allows concurrent readers alongside writers
PRAGMA busy_timeout = 5000;       -- Blocks up to 5000ms on lock contention before returning SQLITE_BUSY
PRAGMA foreign_keys = ON;         -- Enforces relational integrity across parent-child records
PRAGMA synchronous = NORMAL;      -- Synchronizes WAL on checkpoint; ensures structural page integrity but may lose recent uncheckpointed transactions upon sudden host power failure
```

> [!NOTE]
> **Durability Invariant (synchronous=NORMAL):**
> In WAL mode, `PRAGMA synchronous = NORMAL` synchronizes WAL frames to persistent disk during checkpoints rather than on every individual commit. This prevents database corruption and torn pages, but does NOT guarantee zero data loss if the underlying host loses power or suffers a hard kernel panic. Zero-data-loss durability requires `synchronous = FULL`, which imposes significant fsync disk latency.
>
> **Backup Atomicity Invariant:**
> SQLite's native `VACUUM INTO` command creates a clean standalone database copy without locking readers or writers. However, if a host crash occurs *during* the `VACUUM INTO` operation, the backup target file may be left incomplete or corrupted. For this reason, BreatheWiseAI's restore procedure strictly runs `PRAGMA integrity_check` and `PRAGMA foreign_key_check` on the backup file *before* executing atomic file swap (`renameSync`), rolling back safely if the backup fails integrity checks.

---

## 5. Database Migrations, Maintenance & Disaster Recovery

### 5.1 Idempotent Migration Engine

Database schema upgrades are governed by an automated, transactional migration manager (`src/lib/db/reliability.ts` and `src/lib/db/schema.ts`):
- Every migration is wrapped in a dedicated transaction.
- Completed migrations are recorded in the `_migrations` tracking table with ISO timestamps and version tags.
- Re-running migrations on container reboot is 100% idempotent and safe.

### 5.2 Hot Online Database Backup Procedure

SQLite in WAL mode supports online hot backups without locking read queries or rejecting writes:

```bash
#!/bin/bash
# scripts/backup-database.sh
set -euo pipefail

BACKUP_DIR="/backups/breathewise"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="${BACKUP_DIR}/breathewise_${TIMESTAMP}.db"
DB_PATH="${DATABASE_URL:-/data/breathewise.db}"

mkdir -p "${BACKUP_DIR}"

# Execute hot vacuum backup using SQLite CLI
sqlite3 "${DB_PATH}" "VACUUM INTO '${BACKUP_FILE}';"

# Verify integrity of backup
sqlite3 "${BACKUP_FILE}" "PRAGMA integrity_check;" | grep -q "ok"

# Retain backups for 30 days
find "${BACKUP_DIR}" -type f -name "breathewise_*.db" -mtime +30 -delete

echo "Backup completed successfully: ${BACKUP_FILE}"
```

### 5.3 Database Integrity Verification

To audit physical storage integrity and foreign key validity:
```bash
sqlite3 /data/breathewise.db "PRAGMA integrity_check;"
# Expected output: ok

sqlite3 /data/breathewise.db "PRAGMA foreign_key_check;"
# Expected output: (empty, indicating zero orphaned records)
```

---

## 6. Health Monitoring & Dual-Tier Probes

BreatheWiseAI exposes dual health endpoints under `/api/health` to serve container orchestration platforms accurately:

### 6.1 Liveness Probe (`GET /api/health?type=liveness`)
- **Purpose:** Fast container heartbeat check to verify the Node.js event loop is responding.
- **Dependencies:** Strictly zero. Does NOT touch the database, filesystem, or external network.
- **Orchestrator Action:** If this fails (e.g., event loop frozen or OOM deadlock), the container is restarted.
- **Expected Status:** HTTP 200 OK.
```json
{
  "status": "ok",
  "check": "liveness",
  "service": "breathewise-ai",
  "timestamp": "2026-11-28T14:20:00.000Z",
  "uptime": 1420.5
}
```

### 6.2 Readiness Probe (`GET /api/health?type=readiness`)
- **Purpose:** Deep subsystem readiness check before traffic is routed to the container.
- **Dependencies Evaluated:**
  1. SQLite database connectivity (`SELECT 1`).
  2. WAL mode and pragmas (`foreign_keys`, `busy_timeout`).
  3. Schema migration version and table write test.
  4. External provider configuration status (`GEMINI_API_KEY`, `OPENWEATHER_API_KEY`).
- **HTTP Response Rules:**
  - Database reachable & healthy: **HTTP 200 OK** (Status: `"ok"` or `"degraded"` if provider keys are missing).
  - Database unreachable or write failure: **HTTP 503 Service Unavailable** (Status: `"unhealthy"`).
- **Orchestrator Action:** If this fails, traffic routing is paused while the container is given time to initialize.

---

## 7. Observability, Logging & Incident Troubleshooting

### 7.1 Structured JSON Logging Format

Production logs are output to `stdout` in newline-delimited JSON. Every log entry conforms to the schema:

```json
{
  "timestamp": "2026-11-28T14:22:00.123Z",
  "level": "info",
  "service": "breathewise-ai",
  "correlationId": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "message": "Air quality telemetry retrieved successfully",
  "durationMs": 42.5,
  "context": {
    "provider": "OpenWeather",
    "location": { "lat": "[REDACTED_COORDINATE]", "lon": "[REDACTED_COORDINATE]" },
    "aqi": 3
  }
}
```

### 7.2 Sensitive Data Redaction Rules

The logging pipeline automatically strips:
- Authorization headers (`Bearer ...`)
- API keys matching `AIza...`, `sk-...`, `ey...`
- Passwords, cookies, session secrets, and credentials
- User email addresses
- Fine-grained geographic coordinates (`lat`, `latitude`, `lon`, `longitude`)

### 7.3 Incident Troubleshooting Runbooks

#### Runbook 1: Database Lock Contention (`SQLITE_BUSY`)
- **Symptoms:** HTTP 500 responses with `database is locked` or `SQLITE_BUSY`.
- **Root Cause:** A long-running write transaction exceeded the 5000ms `busy_timeout`.
- **Mitigation:**
  1. Check disk I/O latency on persistent volume.
  2. Ensure WAL mode is active: `sqlite3 /data/breathewise.db "PRAGMA journal_mode;"` must return `wal`.
  3. Execute `PRAGMA wal_checkpoint(TRUNCATE);` to flush pending WAL logs.

#### Runbook 2: Upstream Provider Rate Limiting (HTTP 429)
- **Symptoms:** Client receives 429 responses with code `RATE_LIMITED` or `UPSTREAM_RATE_LIMITED`.
- **Root Cause:** External provider quota exceeded or high burst volume from client IP.
- **Mitigation:**
  1. The system automatically responds with standard `Retry-After` headers.
  2. Bounded retries with exponential backoff prevent thundering herd spikes.
  3. In-memory response caching (10-minute s-maxage) serves repeat coordinates without upstream calls.

#### Runbook 3: Upstream Authentication Failure (HTTP 502 / AUTH_ERROR)
- **Symptoms:** Logs record `AUTH_ERROR` for OpenWeather or Gemini.
- **Root Cause:** Key expired, revoked, or billing disabled in Google Cloud / OpenWeather console.
- **Mitigation:**
  1. Verify readiness probe: `/api/health?type=readiness`.
  2. Test API key manually with upstream provider via `curl`.
  3. Deploy rotated key using Section 3.2.

---

## 8. Summary of Known Operational Boundaries

1. **Single-Writer Concurrency:** SQLite supports unlimited concurrent readers via WAL mode, but serializes write transactions. High-concurrency write workloads (>500 writes/sec) should transition to PostgreSQL or Turso.
2. **Ephemeral Runtimes:** Serverless function deployments require external database adapters; file-based SQLite requires persistent disk volume mounts.
3. **Payload Limits:** Inbound JSON payloads on API mutation endpoints are strictly capped at 32 KB to neutralize memory exhaustion vectors.
