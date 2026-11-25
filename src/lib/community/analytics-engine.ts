import { getDb } from "../db/connection";
import { ensureDatabaseMigrated } from "../db/migrations";
import { campaignRepository } from "./campaign-repository";
import { activityRepository } from "./activity-repository";
import { participationRepository } from "./participation-repository";
import { getCommunityActionById } from "./action-library";
import { CampaignAnalytics } from "@/types/community-persistence";

export function computeCampaignAnalytics(campaignId: string): CampaignAnalytics {
  ensureDatabaseMigrated();
  const db = getDb();
  const campaign = campaignRepository.getById(campaignId);
  if (!campaign) {
    throw new Error(`NOT_FOUND: Campaign '${campaignId}' does not exist.`);
  }

  // 1. Total Registered Participants in this community
  const memberRow = db.prepare(`
    SELECT COUNT(DISTINCT user_id) as count FROM community_memberships WHERE community_id = ?
  `).get(campaign.communityId) as { count: number };
  const totalRegisteredParticipants = memberRow.count;

  // 2. Activities breakdown
  const activities = activityRepository.getByCampaignId(campaignId);
  const activitiesTotal = activities.length;
  const activitiesPlanned = activities.filter((a) => a.status === "planned").length;
  const activitiesOngoing = activities.filter((a) => a.status === "ongoing").length;
  const activitiesCompleted = activities.filter((a) => a.status === "completed").length;
  const activitiesCancelled = activities.filter((a) => a.status === "cancelled").length;

  const validTargetActivities = activitiesTotal - activitiesCancelled;
  const activityCompletionRate =
    validTargetActivities > 0 ? Math.round((activitiesCompleted / validTargetActivities) * 100) : 0;

  // 3. Participations breakdown
  const allParticipations = participationRepository.getByCampaignId(campaignId);
  const totalContributionsCount = allParticipations.length;

  // Filter out superseded original records if corrected, so we don't double count for analytics
  const correctedOriginalIds = new Set(
    allParticipations.filter((p) => p.isCorrection && p.originalRecordId).map((p) => p.originalRecordId!)
  );
  const activeParticipations = allParticipations.filter((p) => !correctedOriginalIds.has(p.id));

  // Unique contributors
  const uniqueContributors = new Set(activeParticipations.map((p) => p.userId));
  const totalActualContributors = uniqueContributors.size;

  // Verification breakdown
  let selfReported = 0;
  let organizerRecorded = 0;
  let independentlyVerified = 0;

  activeParticipations.forEach((p) => {
    if (p.verificationStatus === "self_reported") selfReported++;
    else if (p.verificationStatus === "organizer_recorded") organizerRecorded++;
    else if (p.verificationStatus === "independently_verified") independentlyVerified++;
  });

  // Trends by date
  const dateMap = new Map<string, { count: number; users: Set<string> }>();
  activeParticipations.forEach((p) => {
    const d = p.createdAt.split("T")[0];
    const cur = dateMap.get(d) || { count: 0, users: new Set<string>() };
    cur.count++;
    cur.users.add(p.userId);
    dateMap.set(d, cur);
  });

  const trendsByDate = Array.from(dateMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, data]) => ({
      date,
      contributionsCount: data.count,
      contributorsCount: data.users.size,
    }));

  // Contributions by type
  const typeMap = new Map<string, { count: number; totalQty: number | null; unit: string | null }>();
  activeParticipations.forEach((p) => {
    const cur = typeMap.get(p.contributionType) || { count: 0, totalQty: null, unit: p.unit };
    cur.count++;
    if (p.quantity != null) {
      cur.totalQty = (cur.totalQty ?? 0) + p.quantity;
    }
    typeMap.set(p.contributionType, cur);
  });

  const contributionsByType = Array.from(typeMap.entries()).map(([type, data]) => ({
    type,
    count: data.count,
    totalQuantity: data.totalQty != null ? Math.round(data.totalQty * 100) / 100 : null,
    unit: data.unit,
  }));

  // Data completeness score (based on date, non-null quantity, unit, and notes)
  let completenessScore = 100;
  if (activeParticipations.length > 0) {
    let completedFields = 0;
    const totalFields = activeParticipations.length * 4; // date, contributorName, contributionType, notes/quantity
    activeParticipations.forEach((p) => {
      if (p.createdAt) completedFields++;
      if (p.contributorName) completedFields++;
      if (p.contributionType) completedFields++;
      if (p.quantity != null || p.notes) completedFields++;
    });
    completenessScore = Math.round((completedFields / totalFields) * 100);
  }

  // 4. Environmental Impact Calculation (Separating Scope 1/2 operational CO2 from Scope 3 lifecycle CO2e)
  // Potential impact comes from the campaign model
  const potOperational = campaign.estimatedImpact?.potentialOperationalCO2Kg ?? null;
  const potLifecycle = campaign.estimatedImpact?.potentialLifecycleCO2eKg ?? null;
  const potTotal = campaign.estimatedImpact?.potentialAvoidedKgCO2e ?? null;

  // Recorded actual impact calculation based on activity actions and voluntary quantities
  let recOperational: number | null = null;
  let recLifecycle: number | null = null;

  activeParticipations.forEach((p) => {
    const activity = activities.find((a) => a.id === p.activityId);
    if (!activity) return;
    const action = getCommunityActionById(activity.communityActionId);
    if (!action || !action.potentialAvoidedKgCO2ePerUnit) return;

    const quantityMultiplier = p.quantity != null && p.quantity > 0 ? p.quantity : 1;
    const isLifecycle =
      action.category === "waste_management" ||
      Boolean(action.accountingBoundary?.toLowerCase().includes("scope 3"));

    if (isLifecycle) {
      recLifecycle = (recLifecycle ?? 0) + action.potentialAvoidedKgCO2ePerUnit * quantityMultiplier;
    } else {
      recOperational = (recOperational ?? 0) + action.potentialAvoidedKgCO2ePerUnit * quantityMultiplier;
    }
  });

  const roundedRecOperational = recOperational !== null ? Math.round(recOperational * 100) / 100 : null;
  const roundedRecLifecycle = recLifecycle !== null ? Math.round(recLifecycle * 100) / 100 : null;

  let recTotal: number | null = null;
  if (roundedRecOperational !== null || roundedRecLifecycle !== null) {
    recTotal = Math.round(((roundedRecOperational ?? 0) + (roundedRecLifecycle ?? 0)) * 100) / 100;
  }

  return {
    campaignId: campaign.id,
    campaignTitle: campaign.title,
    campaignStatus: campaign.status,
    storageMode: campaign.storageMode,
    totalRegisteredParticipants,
    totalActualContributors,
    totalContributionsCount,
    activitiesTotal,
    activitiesPlanned,
    activitiesOngoing,
    activitiesCompleted,
    activitiesCancelled,
    activityCompletionRate,
    dataCompletenessScore: completenessScore,
    trendsByDate,
    contributionsByType,
    verificationBreakdown: {
      selfReported,
      organizerRecorded,
      independentlyVerified,
    },
    environmentalImpact: {
      potentialOperationalCO2Kg: potOperational,
      potentialLifecycleCO2eKg: potLifecycle,
      potentialTotalCO2eKg: potTotal,
      recordedOperationalCO2Kg: roundedRecOperational,
      recordedLifecycleCO2eKg: roundedRecLifecycle,
      recordedTotalCO2eKg: recTotal,
      accountingBoundary:
        campaign.estimatedImpact?.accountingBoundary ||
        "Scope 1/2 Direct Fuel/Grid Operational CO2 vs Scope 3 Life-Cycle Packaging CO2e",
      calculationAssumptions: campaign.estimatedImpact?.calculationAssumptions || [
        "CEA Version 22.0 FY 2025-26 grid electricity factor (0.675 kg CO2/kWh at busbars).",
        "ARAI/TERI 2022 MIDC tailpipe combustion and DMRC/TERI 2023 Metro traction factors.",
        "EPA WARM v15 packaging source reduction (18.5g PET = 0.044 kg CO2e, 5.5g HDPE = 0.009 kg CO2e).",
        "STRICT NON-VERIFICATION: Self-reported or organizer-recorded contributions do NOT constitute certified carbon credits or independently verified physical reductions.",
      ],
      isIndependentlyVerified: false,
    },
    generatedAt: new Date().toISOString(),
  };
}
