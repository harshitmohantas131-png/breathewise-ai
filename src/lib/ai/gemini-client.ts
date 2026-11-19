import "server-only";
import { GoogleGenAI, Type } from "@google/genai";
import {
  parseAndValidateAssistantJson,
  StructuredAssistantResponseOutput,
} from "@/lib/validation/assistant-schema";
import { BREATHEWISE_ASSISTANT_SYSTEM_PROMPT } from "@/lib/ai/system-prompts";
import { formatContextForPrompt } from "@/lib/ai/air-quality-context";
import { EnvironmentalContextSnapshot, UserPreferences } from "@/types/assistant";

/**
 * Server-side Google Gemini API client and assistant generation service.
 *
 * CRITICAL ARCHITECTURAL RULES:
 * 1. Server-Only Isolation: This module MUST ONLY be executed on the server.
 * 2. Key Privacy: GEMINI_API_KEY is never exposed to the client or browser bundle.
 * 3. Sanitized Error Handling: Internal stack traces, raw HTTP payloads, and secrets
 *    are never propagated to the client.
 */

let cachedClient: GoogleGenAI | null = null;

export const DEFAULT_GEMINI_MODEL =
  process.env.GEMINI_MODEL || "gemini-2.0-flash";

export function getGeminiClient(): GoogleGenAI {
  if (typeof window !== "undefined") {
    throw new Error(
      "[BreatheWiseAI Security Guard] getGeminiClient() cannot be invoked in the browser. Gemini calls must remain server-side."
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === "") {
    throw new Error(
      "GEMINI_API_KEY is not configured in the server environment. Please set GEMINI_API_KEY in .env.local"
    );
  }

  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }

  return cachedClient;
}

/**
 * Reset cached client (useful for unit tests with changed environment variables).
 */
export function resetCachedClient(): void {
  cachedClient = null;
}

/**
 * Structured output schema definition conforming to @google/genai OpenAPI Type specs.
 */
const assistantResponseSchema = {
  type: Type.OBJECT,
  properties: {
    message: {
      type: Type.STRING,
      description: "Main natural-language explanation answering the user inquiry.",
    },
    summary: {
      type: Type.STRING,
      description: "Short 1-2 sentence overview of current pollution conditions.",
    },
    recommendations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Array of concrete, actionable exposure-reduction steps.",
    },
    indoorGuidance: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Indoor air quality guidance, HEPA filter tips, and ventilation timing.",
    },
    outdoorGuidance: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Outdoor activity precautions, transit mode suggestions, or mask advice.",
    },
    limitations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Scientific limitations, sensor provenance, and disclaimer notes.",
    },
    followUpQuestions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "2-4 logical suggested follow-up questions for the user.",
    },
  },
  required: [
    "message",
    "summary",
    "recommendations",
    "indoorGuidance",
    "outdoorGuidance",
    "limitations",
    "followUpQuestions",
  ],
};

export interface GenerateAssistantOptions {
  userMessage: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  contextSnapshot: EnvironmentalContextSnapshot;
  preferences?: UserPreferences;
  timeoutMs?: number;
  modelName?: string;
}

export interface AssistantGenerationResult {
  structuredResponse: StructuredAssistantResponseOutput;
  model: string;
  timestamp: string;
}

/**
 * Executes a structured, context-grounded request to Google Gemini.
 */
export async function generateAssistantResponse(
  options: GenerateAssistantOptions
): Promise<AssistantGenerationResult> {
  const client = getGeminiClient();
  const model = options.modelName || DEFAULT_GEMINI_MODEL;
  const timeoutMs = options.timeoutMs ?? 15_000;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    // 1. Build prompt components with strict XML delimiters
    const contextBlock = formatContextForPrompt(options.contextSnapshot);

    let preferencesBlock = "";
    if (options.preferences && Object.keys(options.preferences).length > 0) {
      preferencesBlock = `\n<user_preferences>
Household Type: ${options.preferences.householdType || "Not specified"}
Outdoor Activity Frequency: ${options.preferences.outdoorActivityFrequency || "Not specified"}
Commute Mode: ${options.preferences.commuteMode || "Not specified"}
General Preferences: ${options.preferences.generalPreferences || "None"}
</user_preferences>`;
    }

    let historyBlock = "";
    if (options.history && options.history.length > 0) {
      const formattedTurns = options.history
        .map(
          (h) =>
            `[${h.role === "user" ? "USER_PREVIOUS" : "ASSISTANT_PREVIOUS"}]: ${h.content.replace(
              /<\/?conversation_history>/g,
              ""
            )}`
        )
        .join("\n\n");
      historyBlock = `\n<conversation_history>\n${formattedTurns}\n</conversation_history>`;
    }

    const prompt = `${contextBlock}
${preferencesBlock}
${historyBlock}

<current_user_query>
${options.userMessage}
</current_user_query>

INSTRUCTIONS FOR GENERATION:
1. Ground your response in the <trusted_air_quality_context> provided above.
2. If status is UNAVAILABLE, state clearly that live location-specific readings are missing.
3. Obey all safety guidelines, scientific scale distinctions, and health boundaries from your system prompt.
4. Output MUST be valid JSON conforming strictly to the requested schema.`;

    // 2. Call Gemini via official @google/genai SDK
    const response = await client.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction: BREATHEWISE_ASSISTANT_SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseSchema: assistantResponseSchema,
        maxOutputTokens: 1500,
        temperature: 0.3,
        abortSignal: controller.signal,
      },
    });

    clearTimeout(timeoutId);

    const rawText = response.text;
    if (!rawText) {
      throw new Error("Model returned an empty response candidate.");
    }

    // 3. Validate structured output through Zod
    const validation = parseAndValidateAssistantJson(rawText);
    if (!validation.success) {
      throw new Error(`Model response validation failed: ${validation.error}`);
    }

    return {
      structuredResponse: validation.data,
      model,
      timestamp: new Date().toISOString(),
    };
  } catch (err: unknown) {
    clearTimeout(timeoutId);

    if (err instanceof Error) {
      if (err.name === "AbortError" || controller.signal.aborted) {
        throw new Error(
          `Gemini request timed out after ${timeoutMs}ms. Please try again.`
        );
      }

      const msg = err.message || "";
      if (
        msg.includes("API_KEY_INVALID") ||
        msg.includes("401") ||
        msg.includes("403")
      ) {
        throw new Error(
          "Gemini API authentication failed. The configured GEMINI_API_KEY is invalid or unauthorized."
        );
      }

      if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
        throw new Error(
          "Gemini API rate limit exceeded. Please wait a moment before sending another message."
        );
      }

      throw err;
    }

    throw new Error("Unknown error occurred during Gemini assistant generation.");
  }
}
