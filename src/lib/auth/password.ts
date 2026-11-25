import crypto from "node:crypto";

/**
 * OWASP & NIST SP 800-63B benchmarked work factor for PBKDF2-HMAC-SHA256:
 * Default 210,000 iterations provides robust resistance against GPU/ASIC brute-force
 * attacks while maintaining interactive authentication latency (~10-15ms).
 */
const ITERATIONS = parseInt(process.env.PBKDF2_ITERATIONS || "210000", 10);
const KEY_LENGTH = 64;
const DIGEST = "sha256";

/**
 * Derives a secure password hash with a 256-bit (32 bytes) cryptographically random
 * or supplied salt using PBKDF2-HMAC-SHA256.
 */
export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(32).toString("hex");
  const hash = crypto.pbkdf2Sync(password, salt, ITERATIONS, KEY_LENGTH, DIGEST).toString("hex");
  return { hash, salt };
}

/**
 * Verifies a plaintext password against a stored PBKDF2 hash and salt using
 * constant-time comparison to prevent timing side-channel attacks.
 */
export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const computed = hashPassword(password, salt).hash;
  const bufComputed = Buffer.from(computed, "utf8");
  const bufHash = Buffer.from(hash, "utf8");

  // Constant-time comparison requires identical buffer lengths
  if (bufComputed.length !== bufHash.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufComputed, bufHash);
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
