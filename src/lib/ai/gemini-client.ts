import "server-only";
import { GoogleGenAI } from "@google/genai";

/**
 * Server-side Google Gemini API client initialization.
 *
 * CRITICAL ARCHITECTURAL RULE:
 * This client MUST ONLY be instantiated on the server side (API routes, server actions).
 * API keys must never be exposed to the browser or prefixed with NEXT_PUBLIC_.
 */

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  if (typeof window !== "undefined") {
    throw new Error(
      "[BreatheWiseAI Security Guard] getGeminiClient() cannot be invoked in the browser. Gemini calls must remain server-side."
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "[BreatheWiseAI Configuration] GEMINI_API_KEY environment variable is not configured. Please define it in your server environment."
    );
  }

  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }

  return cachedClient;
}

export const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";

