import {
  CampaignImpactEstimate,
  CampaignStatus,
  IntendedParticipantGroup,
} from "./community-action";

/**
 * Community role hierarchy for access control.
 * owner > organizer > contributor > viewer
 */
export type CommunityRole = "owner" | "organizer" | "contributor" | "viewer";

/**
 * Activity lifecycle status.
 */
export type ActivityStatus = "planned" | "ongoing" | "completed" | "cancelled";

/**
 * Verification tier for voluntary community participation records.
 * STRICT: Self-reported participation is NEVER presented as independently verified!
 */
export type ParticipationVerificationStatus =
  | "self_reported"
  | "organizer_recorded"
  | "independently_verified";

/**
 * Underlying storage mode for campaign persistence.
 */
export type StorageMode = "durable_sqlite" | "in_memory_demo";

/**
 * User representation in the community system.
 */
export interface CommunityUser {
  id: string;
  email: string;
  displayName: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Community entity (RWA, school, workplace, neighborhood).
 */
export interface Community {
  id: string;
  name: string;
  slug: string;
  description: string;
  locationId: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Membership linking user to a community with a defined role.
 */
export interface CommunityMembership {
  id: string;
  userId: string;
  communityId: string;
  role: CommunityRole;
  userEmail?: string;
  displayName?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Active authenticated session.
 */
export interface AuthSession {
  id: string;
  userId: string;
  token: string;
  expiresAt: string;
  createdAt: string;
}

/**
 * Full session user context with community memberships.
 */
export interface AuthUserContext {
  user: CommunityUser;
  activeCommunity: Community;
  role: CommunityRole;
  memberships: CommunityMembership[];
}

/**
 * Persistent campaign record.
 */
export interface PersistentCampaign {
  id: string;
  communityId: string;
  createdBy: string;
  title: string;
  objective: string;
  targetParticipantGroup: IntendedParticipantGroup;
  selectedActionIds: string[];
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  requiredResources: string[];
  status: CampaignStatus;
  locationId?: string;
  isPublic?: boolean;
  notes?: string;
  estimatedImpact?: CampaignImpactEstimate;
  storageMode: StorageMode;
  persistenceDisclosure: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Structured activity within a community campaign.
 */
export interface CampaignActivity {
  id: string;
  campaignId: string;
  communityActionId: string;
  title: string;
  description: string;
  assignedRole: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  status: ActivityStatus;
  targetParticipationCount: number | null;
  locationDescription?: string | null;
  resourceRequirements: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Voluntary participation ledger entry.
 */
export interface ParticipationRecord {
  id: string;
  activityId: string;
  campaignId: string;
  userId: string;
  contributorName: string;
  contributionType: string;
  quantity: number | null;
  unit: string | null;
  verificationStatus: ParticipationVerificationStatus;
  isCorrection: boolean;
  originalRecordId?: string | null;
  notes?: string | null;
  recordedBy: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Deterministic participation analytics summary.
 */
export interface CampaignAnalytics {
  campaignId: string;
  campaignTitle: string;
  campaignStatus: CampaignStatus;
  storageMode: StorageMode;
  totalRegisteredParticipants: number;
  totalActualContributors: number;
  totalContributionsCount: number;
  activitiesTotal: number;
  activitiesPlanned: number;
  activitiesOngoing: number;
  activitiesCompleted: number;
  activitiesCancelled: number;
  activityCompletionRate: number; // 0 - 100 percentage
  dataCompletenessScore: number;  // 0 - 100 percentage
  trendsByDate: Array<{
    date: string;
    contributionsCount: number;
    contributorsCount: number;
  }>;
  contributionsByType: Array<{
    type: string;
    count: number;
    totalQuantity: number | null;
    unit: string | null;
  }>;
  verificationBreakdown: {
    selfReported: number;
    organizerRecorded: number;
    independentlyVerified: number;
  };
  environmentalImpact: {
    potentialOperationalCO2Kg: number | null;
    potentialLifecycleCO2eKg: number | null;
    potentialTotalCO2eKg: number | null;
    recordedOperationalCO2Kg: number | null;
    recordedLifecycleCO2eKg: number | null;
    recordedTotalCO2eKg: number | null;
    accountingBoundary: string;
    calculationAssumptions: string[];
    isIndependentlyVerified: false;
  };
  generatedAt: string;
}

/**
 * Audit log entry for secure operational accountability.
 */
export interface AuditLogEntry {
  id: string;
  communityId: string;
  campaignId?: string | null;
  userId: string;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, unknown>;
  createdAt: string;
}
