import crypto from "node:crypto";

/**
 * OWASP Password Storage & ASVS 5.0 Work Factor for PBKDF2-HMAC-SHA256:
 * OWASP specifically recommends a minimum of 600,000 iterations for PBKDF2-HMAC-SHA256.
 *
 * Security Invariant:
 * In production (NODE_ENV === "production"), configuration values cannot silently
 * weaken security below 600,000 iterations.
 */
export const MIN_PRODUCTION_ITERATIONS = 600_000;
const KEY_LENGTH = 64;
const DIGEST = "sha256";

/**
 * Resolves the active PBKDF2 iteration target.
 * Production environments strictly enforce a floor of 600,000 iterations.
 */
export function getTargetIterations(): number {
  const isProduction = process.env.NODE_ENV === "production";
  const configured = parseInt(process.env.PBKDF2_ITERATIONS || "600000", 10);

  if (isProduction) {
    if (isNaN(configured) || configured < MIN_PRODUCTION_ITERATIONS) {
      return MIN_PRODUCTION_ITERATIONS;
    }
    return configured;
  }

  // Non-production (development or unit testing)
  if (isNaN(configured) || configured < 1000) {
    return MIN_PRODUCTION_ITERATIONS;
  }
  return configured;
}

/**
 * Derives a secure password hash with a 256-bit (32 bytes) cryptographically random
 * or supplied salt using PBKDF2-HMAC-SHA256.
 *
 * Stored Hash Format:
 * `pbkdf2:sha256:<iterations>:<hashHex>`
 * Embedding the algorithm and work factor enables zero-downtime work-factor upgrades
 * and backwards-compatible verification of existing accounts.
 */
export function hashPassword(
  password: string,
  existingSalt?: string,
  customIterations?: number
): { hash: string; salt: string; iterations: number } {
  const iterations = customIterations || getTargetIterations();
  const salt = existingSalt || crypto.randomBytes(32).toString("hex");
  const derivedHex = crypto.pbkdf2Sync(password, salt, iterations, KEY_LENGTH, DIGEST).toString("hex");
  const hash = `pbkdf2:${DIGEST}:${iterations}:${derivedHex}`;
  return { hash, salt, iterations };
}

/**
 * Verifies a plaintext password against a stored PBKDF2 hash and salt using
 * constant-time comparison to prevent timing side-channel attacks.
 *
 * Backwards Compatibility:
 * 1. Supports modern prefixed hashes: `pbkdf2:sha256:<iterations>:<hashHex>`.
 * 2. Supports legacy unprefixed raw hex hashes (migrated transparently on login):
 *    evaluates 210,000 iterations (Level 8.0.1) and 10,000 iterations (Level 8.0).
 * 3. Safely returns false for malformed or unknown formats without throwing exceptions.
 */
export function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  if (!storedHash || typeof storedHash !== "string" || !salt || typeof salt !== "string") {
    return false;
  }

  try {
    if (storedHash.startsWith("pbkdf2:sha256:")) {
      const parts = storedHash.split(":");
      if (parts.length !== 4) {
        return false;
      }
      const iterations = parseInt(parts[2], 10);
      const expectedHex = parts[3];

      if (isNaN(iterations) || iterations <= 0 || !expectedHex) {
        return false;
      }

      const computedHex = crypto.pbkdf2Sync(password, salt, iterations, KEY_LENGTH, DIGEST).toString("hex");
      return timingSafeCompare(computedHex, expectedHex);
    }

    // Legacy unprefixed raw hex verification (Level 8.0.1: 210,000 iterations)
    const computed210k = crypto.pbkdf2Sync(password, salt, 210_000, KEY_LENGTH, DIGEST).toString("hex");
    if (timingSafeCompare(computed210k, storedHash)) {
      return true;
    }

    // Legacy unprefixed raw hex verification (Level 8.0: 10,000 iterations)
    const computed10k = crypto.pbkdf2Sync(password, salt, 10_000, KEY_LENGTH, DIGEST).toString("hex");
    if (timingSafeCompare(computed10k, storedHash)) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

/**
 * Determines whether a stored password hash requires rehashing to meet
 * modern OWASP security thresholds (e.g. legacy format or iterations < target).
 */
export function needsRehash(storedHash: string): boolean {
  if (!storedHash || !storedHash.startsWith("pbkdf2:sha256:")) {
    return true;
  }
  const parts = storedHash.split(":");
  if (parts.length !== 4) {
    return true;
  }
  const iterations = parseInt(parts[2], 10);
  if (isNaN(iterations) || iterations < getTargetIterations()) {
    return true;
  }
  return false;
}

/**
 * Performs timing-safe equality check between two hex strings.
 */
function timingSafeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Generates a 256-bit cryptographically strong session token.
 */
export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

/**
 * Computes a SHA-256 hash of a session token for secure database storage.
 */
export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}
