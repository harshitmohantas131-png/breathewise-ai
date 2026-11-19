export type AssistantRole = "user" | "assistant" | "system";

export interface ChatMessage {
  id: string;
  role: AssistantRole;
  content: string;
  timestamp: string;
  suggestedActions?: string[];
  emissionImpactNote?: string;
}

export interface AssistantSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

