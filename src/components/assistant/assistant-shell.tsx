"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sparkles,
  Bot,
  User,
  Send,
  Trash2,
  RefreshCw,
  AlertTriangle,
  MapPin,
  Shield,
  Info,
  SlidersHorizontal,
  CheckCircle2,
  Home,
  Compass,
  ArrowRight,
  Clock,
  Radio,
  FileText,
} from "lucide-react";
import { useAssistantChat } from "@/hooks/use-assistant-chat";
import { MONITORED_URBAN_CENTERS } from "@/lib/aq/location-resolver";
import { HouseholdType, OutdoorActivityFrequency, CommuteMode } from "@/types/assistant";

const STARTER_QUESTIONS = [
  "What does today's air quality mean for my family?",
  "Should I exercise outdoors today?",
  "How can I reduce indoor pollution?",
  "What precautions should children take?",
  "Explain PM2.5 in simple language.",
];

export function AssistantShell() {
  const {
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
  } = useAssistantChat();

  const [inputMessage, setInputMessage] = useState("");
  const [showPreferences, setShowPreferences] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll on new message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || isLoading) return;
    sendMessage(inputMessage);
    setInputMessage("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const latestAssistantMessage = [...messages]
    .reverse()
    .find((m) => m.role === "assistant");
  const followUpQuestions =
    latestAssistantMessage?.structuredResponse?.followUpQuestions || [];

  return (
    <div className="space-y-6">
      {/* Top Controller: Location Context & Preferences Bar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {/* Location Picker */}
          <div className="flex items-center gap-1.5 bg-white border border-forest-200 rounded-lg px-3 py-1.5 text-xs shadow-sm">
            <MapPin className="h-3.5 w-3.5 text-forest-700" />
            <span className="font-semibold text-forest-950">Grounded City:</span>
            <select
              aria-label="Select grounded city"
              value={selectedLocation.id}
              onChange={(e) => {
                const center = MONITORED_URBAN_CENTERS.find(
                  (c) => c.id === e.target.value
                );
                if (center) {
                  setSelectedLocation({
                    id: center.id,
                    label: center.label,
                    city: center.city,
                    latitude: center.latitude,
                    longitude: center.longitude,
                  });
                }
              }}
              className="bg-transparent text-charcoal-800 font-medium border-none focus:outline-none cursor-pointer"
            >
              {MONITORED_URBAN_CENTERS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* Context Telemetry Pill */}
          {latestContextSnapshot && (
            <div
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs border ${
                latestContextSnapshot.isAvailable
                  ? "bg-mint-50/70 border-mint-200 text-forest-900"
                  : "bg-amber-50/70 border-amber-200 text-amber-900"
              }`}
            >
              <Radio className="h-3 w-3 animate-pulse" />
              <span>
                {latestContextSnapshot.isAvailable
                  ? `Telemetry: ${latestContextSnapshot.locationLabel} (Local Station)`
                  : "No Live Telemetry"}
              </span>
              {latestContextSnapshot.cpcbIndicative?.subIndex && (
                <Badge variant="mint" className="text-[10px] px-1.5 py-0">
                  Sub-Index: {latestContextSnapshot.cpcbIndicative.subIndex}
                </Badge>
              )}
            </div>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowPreferences(!showPreferences)}
            className="text-xs gap-1.5 h-8 border-forest-200"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Preferences</span>
          </Button>
          {messages.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={clearConversation}
              className="text-xs gap-1 h-8 text-charcoal-600 hover:text-red-700 hover:border-red-200"
            >
              <Trash2 className="h-3 w-3" />
              <span>Clear</span>
            </Button>
          )}
        </div>
      </div>

      {/* Expandable Privacy-Conscious Preferences Drawer */}
      {showPreferences && (
        <Card className="border-forest-200 bg-forest-50/40">
          <CardHeader className="py-3 px-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold flex items-center gap-2 text-forest-950">
                <Shield className="h-4 w-4 text-forest-700" />
                <span>Personalization Preferences (Non-Medical & Private)</span>
              </CardTitle>
              <span className="text-[11px] text-charcoal-500">
                Never shared; used only to tailor advice
              </span>
            </div>
          </CardHeader>
          <CardContent className="py-2 px-4 pb-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-charcoal-700 font-medium mb-1">
                Household Context
              </label>
              <select
                aria-label="Household Context"
                value={preferences.householdType || "family"}
                onChange={(e) =>
                  setPreferences({
                    ...preferences,
                    householdType: e.target.value as HouseholdType,
                  })
                }
                className="w-full bg-white border border-forest-200 rounded-md p-1.5 text-xs text-charcoal-900"
              >
                <option value="individual">Individual / Solo adult</option>
                <option value="family">Family with children</option>
                <option value="elderly_household">Elderly household</option>
              </select>
            </div>
            <div>
              <label className="block text-charcoal-700 font-medium mb-1">
                Typical Commute Mode
              </label>
              <select
                aria-label="Typical Commute Mode"
                value={preferences.commuteMode || "public_transport"}
                onChange={(e) =>
                  setPreferences({
                    ...preferences,
                    commuteMode: e.target.value as CommuteMode,
                  })
                }
                className="w-full bg-white border border-forest-200 rounded-md p-1.5 text-xs text-charcoal-900"
              >
                <option value="walking">Walking</option>
                <option value="cycling">Cycling</option>
                <option value="public_transport">Metro / Public Transit</option>
                <option value="car">Personal Car</option>
              </select>
            </div>
            <div>
              <label className="block text-charcoal-700 font-medium mb-1">
                Outdoor Activity Frequency
              </label>
              <select
                aria-label="Outdoor Activity Frequency"
                value={preferences.outdoorActivityFrequency || "occasional"}
                onChange={(e) =>
                  setPreferences({
                    ...preferences,
                    outdoorActivityFrequency: e.target
                      .value as OutdoorActivityFrequency,
                  })
                }
                className="w-full bg-white border border-forest-200 rounded-md p-1.5 text-xs text-charcoal-900"
              >
                <option value="daily">Daily outdoor workouts</option>
                <option value="occasional">Occasional outdoor activity</option>
                <option value="rare">Primarily indoors</option>
              </select>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main Conversation Container */}
      <Card className="border-forest-200 shadow-sm min-h-[480px] flex flex-col justify-between">
        <CardHeader className="border-b border-forest-100 py-3.5 px-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-forest-800 text-mint-300 flex items-center justify-center">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold text-forest-950">
                  BreatheWise Conversational Assistant
                </CardTitle>
                <CardDescription className="text-xs">
                  Grounded in server-validated environmental context & Google Gemini
                </CardDescription>
              </div>
            </div>
            <Badge variant="mint" className="text-[11px] gap-1">
              <Sparkles className="h-3 w-3 text-mint-600" />
              <span>Context-Aware</span>
            </Badge>
          </div>
        </CardHeader>

        {/* Message Thread */}
        <CardContent className="p-4 md:p-6 flex-1 space-y-4 overflow-y-auto max-h-[580px]">
          {/* Empty State / Suggested Starters */}
          {messages.length === 0 && (
            <div className="py-8 px-4 text-center max-w-xl mx-auto space-y-6">
              <div className="inline-flex h-12 w-12 rounded-full bg-forest-100 text-forest-800 items-center justify-center">
                <Sparkles className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-forest-950">
                  How can BreatheWise assist you today?
                </h3>
                <p className="text-xs text-charcoal-600 leading-relaxed">
                  Ask questions about winter smog risks, timing outdoor activity around
                  temperature inversions, indoor air purification, and low-emission routines.
                </p>
              </div>

              {/* Starter Questions Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left pt-2">
                {STARTER_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className="p-3 rounded-lg border border-forest-200/80 bg-white hover:bg-forest-50/60 hover:border-forest-300 text-xs text-charcoal-800 font-medium transition-all text-left flex items-start justify-between group shadow-2xs"
                  >
                    <span>{q}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-forest-400 group-hover:text-forest-700 shrink-0 ml-1 mt-0.5" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Active Chat Turns */}
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {msg.role === "assistant" && (
                <div className="h-7 w-7 rounded-full bg-forest-800 text-mint-300 flex items-center justify-center shrink-0 mt-1">
                  <Bot className="h-3.5 w-3.5" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-2xl p-4 text-xs space-y-3 leading-relaxed shadow-2xs ${
                  msg.role === "user"
                    ? "bg-forest-900 text-white rounded-br-xs"
                    : "bg-white border border-forest-200 text-charcoal-900 rounded-bl-xs"
                }`}
              >
                {/* User Message Text */}
                {msg.role === "user" && <p className="text-sm font-normal">{msg.content}</p>}

                {/* Assistant Structured Response */}
                {msg.role === "assistant" && (
                  <div className="space-y-3">
                    {/* Summary Callout */}
                    {msg.structuredResponse?.summary && (
                      <div className="bg-forest-50 border-l-2 border-forest-600 p-2.5 rounded-r-md text-forest-950 text-xs font-medium">
                        {msg.structuredResponse.summary}
                      </div>
                    )}

                    {/* Main Narrative Message */}
                    <div className="text-xs text-charcoal-800 leading-relaxed whitespace-pre-line">
                      {msg.content}
                    </div>

                    {/* Actionable Recommendations */}
                    {msg.structuredResponse?.recommendations &&
                      msg.structuredResponse.recommendations.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <span className="font-semibold text-forest-900 text-[11px] uppercase tracking-wider flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3 text-forest-700" />
                            <span>Recommended Actions</span>
                          </span>
                          <ul className="space-y-1 pl-1">
                            {msg.structuredResponse.recommendations.map((rec, i) => (
                              <li key={i} className="flex items-start gap-1.5 text-charcoal-700">
                                <span className="text-forest-600 font-bold">•</span>
                                <span>{rec}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                    {/* Indoor & Outdoor Guidance Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {msg.structuredResponse?.indoorGuidance &&
                        msg.structuredResponse.indoorGuidance.length > 0 && (
                          <div className="bg-mint-50/50 border border-mint-100 rounded-md p-2 space-y-1">
                            <span className="font-semibold text-forest-900 text-[11px] flex items-center gap-1">
                              <Home className="h-3 w-3 text-forest-700" />
                              <span>Indoor Guidance</span>
                            </span>
                            <ul className="space-y-0.5 text-[11px] text-charcoal-700">
                              {msg.structuredResponse.indoorGuidance.map((g, i) => (
                                <li key={i}>• {g}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                      {msg.structuredResponse?.outdoorGuidance &&
                        msg.structuredResponse.outdoorGuidance.length > 0 && (
                          <div className="bg-sand-50/60 border border-sand-200 rounded-md p-2 space-y-1">
                            <span className="font-semibold text-charcoal-900 text-[11px] flex items-center gap-1">
                              <Compass className="h-3 w-3 text-forest-700" />
                              <span>Outdoor & Travel</span>
                            </span>
                            <ul className="space-y-0.5 text-[11px] text-charcoal-700">
                              {msg.structuredResponse.outdoorGuidance.map((g, i) => (
                                <li key={i}>• {g}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                    </div>

                    {/* Scientific Limitations & Provenance Disclaimer */}
                    {msg.structuredResponse?.limitations &&
                      msg.structuredResponse.limitations.length > 0 && (
                        <div className="bg-charcoal-50/80 border border-charcoal-200/50 rounded p-2 text-[10px] text-charcoal-600 space-y-0.5">
                          <span className="font-semibold text-charcoal-700 flex items-center gap-1">
                            <Info className="h-2.5 w-2.5 text-charcoal-500" />
                            <span>Scientific Limitations & Provenance</span>
                          </span>
                          {msg.structuredResponse.limitations.map((lim, i) => (
                            <p key={i}>* {lim}</p>
                          ))}
                        </div>
                      )}

                    {/* Context Snapshot Metadata Footer */}
                    {msg.contextSnapshot && (
                      <div className="text-[10px] text-charcoal-500 flex items-center gap-2 pt-1 border-t border-forest-100">
                        <span className="flex items-center gap-1">
                          <Clock className="h-2.5 w-2.5" />
                          <span>Observed: {new Date(msg.contextSnapshot.timestamp).toLocaleTimeString()}</span>
                        </span>
                        <span>•</span>
                        <span>Grounding: {msg.contextSnapshot.locationLabel} (Local Vicinity)</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {msg.role === "user" && (
                <div className="h-7 w-7 rounded-full bg-forest-100 text-forest-800 flex items-center justify-center shrink-0 mt-1">
                  <User className="h-3.5 w-3.5" />
                </div>
              )}
            </div>
          ))}

          {/* Loading Indicator */}
          {isLoading && (
            <div className="flex gap-3 justify-start items-center">
              <div className="h-7 w-7 rounded-full bg-forest-800 text-mint-300 flex items-center justify-center shrink-0">
                <Bot className="h-3.5 w-3.5" />
              </div>
              <div className="bg-forest-50 border border-forest-200 text-forest-900 rounded-2xl rounded-bl-xs px-4 py-2.5 text-xs flex items-center gap-2">
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-forest-700" />
                <span>BreatheWise is analyzing air telemetry & formulating advice...</span>
              </div>
            </div>
          )}

          {/* Error Message Card with Retry */}
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50/80 p-4 space-y-2 text-xs">
              <div className="flex items-center gap-2 text-red-900 font-semibold">
                <AlertTriangle className="h-4 w-4 text-red-600" />
                <span>
                  {errorCode === "CONFIG_ERROR"
                    ? "Configuration Required: GEMINI_API_KEY Missing"
                    : "Assistant Processing Notice"}
                </span>
              </div>
              <p className="text-red-800 leading-relaxed">
                {errorCode === "CONFIG_ERROR"
                  ? "The Google Gemini API key is not configured in your server environment. To enable the AI Assistant, add your free GEMINI_API_KEY to .env.local on the server."
                  : error}
              </p>
              {errorCode !== "CONFIG_ERROR" && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={retryLastMessage}
                  className="text-xs gap-1.5 h-7 border-red-300 hover:bg-red-100/60 text-red-900"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Retry Question</span>
                </Button>
              )}
            </div>
          )}

          {/* Follow-up Interactive Chips */}
          {!isLoading && followUpQuestions.length > 0 && (
            <div className="pt-2 space-y-1.5">
              <span className="text-[11px] font-semibold text-charcoal-600 uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="h-3 w-3 text-forest-600" />
                <span>Suggested Follow-Ups:</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {followUpQuestions.map((fq, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => sendMessage(fq)}
                    className="rounded-full bg-forest-50 border border-forest-200/90 px-3 py-1 text-[11px] font-medium text-forest-900 hover:bg-forest-100 hover:border-forest-300 transition-colors cursor-pointer text-left"
                  >
                    {fq}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </CardContent>

        {/* Input & Dispatch Area */}
        <div className="p-4 border-t border-forest-100 bg-forest-50/20">
          <form onSubmit={handleSubmit} className="space-y-2">
            <div className="relative rounded-xl border border-forest-200 bg-white focus-within:border-forest-600 focus-within:ring-1 focus-within:ring-forest-600 shadow-2xs">
              <textarea
                aria-label="Ask BreatheWise Assistant"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value.slice(0, 1000))}
                onKeyDown={handleKeyDown}
                placeholder="Ask about smog exposure, outdoor exercise, HEPA filters, or clean commuting..."
                rows={2}
                disabled={isLoading}
                className="w-full resize-none bg-transparent p-3 pr-12 text-xs text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none"
              />
              <div className="absolute right-2 bottom-2 flex items-center gap-1">
                <Button
                  type="submit"
                  size="sm"
                  disabled={!inputMessage.trim() || isLoading}
                  aria-label="Send message"
                  className="h-7 w-7 p-0 rounded-lg bg-forest-800 hover:bg-forest-900 text-white disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-charcoal-500 px-1">
              <span>Press Enter to send, Shift+Enter for new line</span>
              <span>{inputMessage.length}/1000</span>
            </div>
          </form>
        </div>
      </Card>
    </div>
  );
}
