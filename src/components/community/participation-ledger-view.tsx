"use client";

import { useState } from "react";
import {
  CampaignActivity,
  CommunityRole,
  ParticipationRecord,
  ParticipationVerificationStatus,
} from "@/types/community-persistence";
import {
  FileCheck2,
  PlusCircle,
  AlertTriangle,
  RotateCcw,
  Trash2,
  X,
  Info,
  ShieldCheck,
  User,
  Scale,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ParticipationLedgerViewProps {
  campaignId: string;
  activities: CampaignActivity[];
  participations: ParticipationRecord[];
  userRole: CommunityRole;
  currentUserId: string;
  currentUserName: string;
  onRefresh: () => void;
}

export function ParticipationLedgerView({
  campaignId,
  activities,
  participations,
  userRole,
  currentUserId,
  currentUserName,
  onRefresh,
}: ParticipationLedgerViewProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [selectedActivityId, setSelectedActivityId] = useState(activities[0]?.id || "");
  const [contributionType, setContributionType] = useState("hours_volunteered");
  const [quantity, setQuantity] = useState<string>("");
  const [unit, setUnit] = useState("hours");
  const [notes, setNotes] = useState("");
  const [verificationType, setVerificationType] = useState<ParticipationVerificationStatus>("self_reported");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Correction state
  const [correctingRecord, setCorrectingRecord] = useState<ParticipationRecord | null>(null);
  const [correctionQty, setCorrectionQty] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");

  const canRecord = userRole === "owner" || userRole === "organizer" || userRole === "contributor";

  const handleRecordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/community/participation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activityId: selectedActivityId,
          campaignId,
          contributorName: currentUserName,
          contributionType,
          quantity: quantity ? parseFloat(quantity) : null,
          unit: unit || null,
          verificationStatus: userRole === "contributor" ? "self_reported" : verificationType,
          notes: notes || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to record participation.");
      }

      setIsRecording(false);
      setQuantity("");
      setNotes("");
      onRefresh();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Error submitting contribution.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctingRecord) return;
    setIsSubmitting(true);

    try {
      const res = await fetch(`/api/community/participation/${correctingRecord.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quantity: correctionQty ? parseFloat(correctionQty) : null,
          unit: correctingRecord.unit,
          correctionReason,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to record correction.");
      }

      setCorrectingRecord(null);
      setCorrectionReason("");
      onRefresh();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Error applying correction.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleWithdraw = async (id: string) => {
    if (!confirm("Are you sure you wish to withdraw this voluntary participation record?")) return;

    try {
      const res = await fetch(`/api/community/participation/${id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json();
        alert(data.error || "Failed to withdraw record.");
        return;
      }

      onRefresh();
    } catch (err) {
      console.error("Error withdrawing record:", err);
    }
  };

  const badgeVerification = (status: ParticipationVerificationStatus) => {
    switch (status) {
      case "self_reported":
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
            Self-Reported
          </span>
        );
      case "organizer_recorded":
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800">
            Organizer-Recorded
          </span>
        );
      case "independently_verified":
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
            Independently Verified
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Voluntary Participation Ledger ({participations.length})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Auditable log of resident and volunteer clean-air contributions.
          </p>
        </div>

        {canRecord && (
          <button
            type="button"
            onClick={() => {
              if (activities.length === 0) {
                alert("Please add at least one campaign activity before recording participation.");
                return;
              }
              setIsRecording(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition shadow-sm"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Record Contribution</span>
          </button>
        )}
      </div>

      {/* Prominent Non-Verification Notice */}
      <div className="p-3 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
        <Info className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
        <div>
          <strong>Participation Accounting Notice:</strong> All voluntary contributions are self-reported or
          organizer-recorded to coordinate community actions. They are transparently labeled and do{" "}
          <strong>NOT</strong> constitute certified carbon credits or independently verified physical emissions
          reductions.
        </div>
      </div>

      {/* Record Participation Form Modal */}
      {isRecording && (
        <form onSubmit={handleRecordSubmit} className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/30 dark:bg-emerald-950/20 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-emerald-100 dark:border-emerald-900/40">
            <span className="text-sm font-semibold text-emerald-950 dark:text-emerald-200">Log Voluntary Clean-Air Contribution</span>
            <button type="button" onClick={() => setIsRecording(false)} className="text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          </div>

          {formError && (
            <div className="p-2.5 rounded-lg bg-red-50 text-red-700 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Activity *</label>
              <select
                value={selectedActivityId}
                onChange={(e) => setSelectedActivityId(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {activities.map((act) => (
                  <option key={act.id} value={act.id}>
                    {act.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Contributor</label>
              <input
                type="text"
                disabled
                value={currentUserName}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 text-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Contribution Type *</label>
              <select
                value={contributionType}
                onChange={(e) => {
                  setContributionType(e.target.value);
                  if (e.target.value === "km_carpooled") setUnit("km");
                  else if (e.target.value === "fans_replaced") setUnit("units");
                  else if (e.target.value === "leaf_sacks_diverted") setUnit("sacks");
                  else setUnit("hours");
                }}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="hours_volunteered">Vigilance & Patrol Hours</option>
                <option value="km_carpooled">Kilometers Carpooled</option>
                <option value="fans_replaced">BLDC Ceiling Fans Installed</option>
                <option value="leaf_sacks_diverted">Organic Leaf Sacks Composted</option>
                <option value="general_participation">General Event Attendance</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Quantity</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="e.g. 4"
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Unit</label>
                <input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Notes / Observation Details</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional notes regarding the contribution..."
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsRecording(false)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition"
            >
              {isSubmitting ? "Submitting..." : "Submit Contribution"}
            </button>
          </div>
        </form>
      )}

      {/* Correction Modal */}
      {correctingRecord && (
        <form onSubmit={handleCorrectionSubmit} className="p-4 rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-blue-100 dark:border-blue-900/40">
            <span className="text-sm font-semibold text-blue-950 dark:text-blue-200">
              Submit Auditable Correction for Record {correctingRecord.id}
            </span>
            <button type="button" onClick={() => setCorrectingRecord(null)} className="text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Corrected Quantity ({correctingRecord.unit || "units"})
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                required
                value={correctionQty}
                onChange={(e) => setCorrectionQty(e.target.value)}
                placeholder="New verified value"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Correction Reason *</label>
              <input
                type="text"
                required
                value={correctionReason}
                onChange={(e) => setCorrectionReason(e.target.value)}
                placeholder="e.g. Corrected odometer reading"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCorrectingRecord(null)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition"
            >
              {isSubmitting ? "Applying..." : "Apply Auditable Correction"}
            </button>
          </div>
        </form>
      )}

      {/* Participation Table / List */}
      {participations.length === 0 ? (
        <div className="text-center py-8 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-500">
          No voluntary participation records recorded yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 font-medium border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Contributor</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Quantity</th>
                <th className="py-2.5 px-3">Verification</th>
                <th className="py-2.5 px-3">Notes</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {participations.map((p) => {
                const isMine = p.userId === currentUserId;
                const canManageRecord = isMine || userRole === "owner" || userRole === "organizer";

                return (
                  <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                    <td className="py-2.5 px-3 font-mono text-slate-500 whitespace-nowrap">
                      {p.createdAt.split("T")[0]}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">
                      {p.contributorName}
                      {p.isCorrection && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                          Correction
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">{p.contributionType.replace(/_/g, " ")}</td>
                    <td className="py-2.5 px-3 font-semibold">
                      {p.quantity != null ? `${p.quantity} ${p.unit || ""}` : "Completed"}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">{badgeVerification(p.verificationStatus)}</td>
                    <td className="py-2.5 px-3 text-slate-500 line-clamp-1 max-w-[200px]" title={p.notes || ""}>
                      {p.notes || "—"}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {canManageRecord && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setCorrectingRecord(p);
                              setCorrectionQty(p.quantity != null ? String(p.quantity) : "");
                            }}
                            className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950"
                            title="Submit correction"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleWithdraw(p.id)}
                            className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
                            title="Withdraw record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
