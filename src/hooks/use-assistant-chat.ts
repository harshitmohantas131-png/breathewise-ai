"use client";

import { useState, useCallback, useRef } from "react";
import {
  ChatMessage,
  UserPreferences,
  StructuredAssistantResponse,
  EnvironmentalContextSnapshot,
} from "@/types/assistant";
import { siteConfig } from "@/config/site";
import { MONITORED_URBAN_CENTERS } from "@/lib/aq/location-resolver";

export interface UseAssistantChatState {
  messages: ChatMessage[];
  isLoading: boolean;
  error: string | null;
  errorCode: string | null;
  selectedLocation: {
    name: string;
    latitude: number;
    longitude: number;
  };
  preferences: UserPreferences;
  latestContextSnapshot: EnvironmentalContextSnapshot | null;
}

export function useAssistantChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const [selectedLocation, setSelectedLocation] = useState({
    id: MONITORED_URBAN_CENTERS[0].id,
    label: MONITORED_URBAN_CENTERS[0].label,
    city: MONITORED_URBAN_CENTERS[0].city,
    latitude: MONITORED_URBAN_CENTERS[0].latitude,
    longitude: MONITORED_URBAN_CENTERS[0].longitude,
  });

  const [preferences, setPreferences] = useState<UserPreferences>({
    householdType: "family",
    commuteMode: "public_transport",
    outdoorActivityFrequency: "occasional",
  });

  const [latestContextSnapshot, setLatestContextSnapshot] =
    useState<EnvironmentalContextSnapshot | null>(null);

  const lastSentMessageRef = useRef<string | null>(null);

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isLoading) return;

      lastSentMessageRef.current = trimmed;
      setError(null);
      setErrorCode(null);

      const userMessageId = `usr_${Date.now()}`;
      const userMessage: ChatMessage = {
        id: userMessageId,
        role: "user",
        content: trimmed,
        timestamp: new Date().toISOString(),
      };

      // Construct history from previous turns (excluding system/empty)
      const historyPayload = messages.slice(-8).map((m) => ({
        role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
        content: m.content,
      }));

      // Append user message immediately
      setMessages((prev) => [...prev, userMessage]);
      setIsLoading(true);

      try {
        const res = await fetch("/api/assistant/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            message: trimmed,
            history: historyPayload,
            location: {
              lat: selectedLocation.latitude,
              lon: selectedLocation.longitude,
            },
            preferences,
          }),
        });

        const json = await res.json();

        if (!res.ok) {
          setError(json.error || `Request failed with HTTP status ${res.status}`);
          setErrorCode(json.code || "REQUEST_FAILED");
          setIsLoading(false);
          return;
        }

        const data = json.data;
        const structured = data.structuredResponse as StructuredAssistantResponse;
        const contextSnap = data.contextSnapshot as EnvironmentalContextSnapshot;

        if (contextSnap) {
          setLatestContextSnapshot(contextSnap);
        }

        const assistantMessage: ChatMessage = {
          id: data.messageId || `asst_${Date.now()}`,
          role: "assistant",
          content: structured.message,
          timestamp: data.timestamp || new Date().toISOString(),
          suggestedActions: structured.recommendations,
          structuredResponse: structured,
          contextSnapshot: contextSnap,
        };

        setMessages((prev) => [...prev, assistantMessage]);
      } catch (err: unknown) {
        setError(
          err instanceof Error
            ? err.message
            : "Network error occurred while connecting to AI assistant."
        );
        setErrorCode("NETWORK_ERROR");
      } finally {
        setIsLoading(false);
      }
    },
    [isLoading, messages, selectedLocation, preferences]
  );

  const retryLastMessage = useCallback(() => {
    if (lastSentMessageRef.current) {
      sendMessage(lastSentMessageRef.current);
    }
  }, [sendMessage]);

  const clearConversation = useCallback(() => {
    setMessages([]);
    setError(null);
    setErrorCode(null);
  }, []);

  return {
    messages,
    isLoading,
    error,
    errorCode,
    selectedLocation,
    setSelectedLocation,
    preferences,
    setPreferences,
    latestContextSnapshot,
    sendMessage,
    retryLastMessage,
    clearConversation,
  };
}
