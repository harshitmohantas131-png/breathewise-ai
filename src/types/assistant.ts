export type AssistantRole = "user" | "assistant" | "system";

export type HouseholdType = "individual" | "family" | "elderly_household";
export type OutdoorActivityFrequency = "daily" | "occasional" | "rare";
export type CommuteMode = "walking" | "cycling" | "public_transport" | "car";

export interface UserPreferences {
  householdType?: HouseholdType;
  outdoorActivityFrequency?: OutdoorActivityFrequency;
  commuteMode?: CommuteMode;
  generalPreferences?: string;
}

/**
 * Validated structured response from BreatheWise AI Gemini Assistant.
 */
export interface StructuredAssistantResponse {
  message: string;
  summary: string;
  recommendations: string[];
  indoorGuidance: string[];
  outdoorGuidance: string[];
  limitations: string[];
  followUpQuestions: string[];
}

/**
 * Grounded environmental context snapshot attached to an assistant turn.
 */
export interface EnvironmentalContextSnapshot {
  locationLabel: string;
  latitude: number;
  longitude: number;
  timestamp: string;
  provider: string;
  openWeatherIndex?: number;
  openWeatherCategory?: string;
  pollutants?: {
    pm25?: number;
    pm10?: number;
    no2?: number;
    so2?: number;
    co?: number;
    o3?: number;
    nh3?: number;
  };
  cpcbIndicative?: {
    dominantPollutant: string;
    subIndex: number;
    category: string;
    isOfficial24HrCPCBNAQIAvailable: boolean;
  };
  usEpaAqi?: {
    aqi: number;
    category: string;
  };
  scientificLimitations: string[];
  isForecast?: boolean;
  isAvailable: boolean;
  unavailabilityReason?: string;
}

export interface ChatMessage {
  id: string;
  role: AssistantRole;
  content: string;
  timestamp: string;
  suggestedActions?: string[];
  emissionImpactNote?: string;
  structuredResponse?: StructuredAssistantResponse;
  contextSnapshot?: EnvironmentalContextSnapshot;
}

export interface AssistantSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface AssistantChatRequest {
  message: string;
  history?: Array<{
    role: "user" | "assistant";
    content: string;
  }>;
  location?: {
    lat: number;
    lon: number;
  };
  preferences?: UserPreferences;
}

export interface AssistantChatResponse {
  success: boolean;
  data: {
    messageId: string;
    timestamp: string;
    model: string;
    structuredResponse: StructuredAssistantResponse;
    contextSnapshot?: EnvironmentalContextSnapshot;
  };
}
