"use client";

import { useState } from "react";
import { ActivityStatus, CampaignActivity, CommunityRole } from "@/types/community-persistence";
import { COMMUNITY_ACTIONS } from "@/lib/community/action-library";
import {
  Calendar,
  CheckCircle2,
  Clock,
  PlusCircle,
  Users,
  MapPin,
  Layers,
  AlertCircle,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface CampaignActivitiesViewProps {
  campaignId: string;
  activities: CampaignActivity[];
  userRole: CommunityRole;
  onRefresh: () => void;
}

export function CampaignActivitiesView({
  campaignId,
  activities,
  userRole,
  onRefresh,
}: CampaignActivitiesViewProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [actionId, setActionId] = useState(COMMUNITY_ACTIONS[0]?.id || "comm_anti_open_burning");
  const [assignedRole, setAssignedRole] = useState("Activity Lead");
  const [startDate, setStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().split("T")[0];
  });
  const [targetCount, setTargetCount] = useState<string>("");
  const [locationDesc, setLocationDesc] = useState("");
  const [resources, setResources] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canManage = userRole === "owner" || userRole === "organizer";

  const handleCreateActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch(`/api/community/campaigns/${campaignId}/activities`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId,
          communityActionId: actionId,
          title,
          description,
          assignedRole,
          startDate,
          endDate,
          targetParticipationCount: targetCount ? parseInt(targetCount, 10) : null,
          locationDescription: locationDesc || null,
          resourceRequirements: resources
            ? resources.split(",").map((r) => r.trim()).filter(Boolean)
            : [],
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create activity.");
      }

      setIsCreating(false);
      setTitle("");
      setDescription("");
      onRefresh();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Error creating activity.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateStatus = async (activityId: string, status: ActivityStatus) => {
    try {
      const res = await fetch(`/api/community/activities/${activityId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });

      if (!res.ok) {
        const data = await res.json();
        alert(data.error || "Failed to update activity status.");
        return;
      }

      onRefresh();
    } catch (err) {
      console.error("Error updating activity:", err);
    }
  };

  const statusBadge = (status: ActivityStatus) => {
    switch (status) {
      case "planned":
        return <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">Planned</span>;
      case "ongoing":
        return <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">Ongoing</span>;
      case "completed":
        return <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300">Completed</span>;
      case "cancelled":
        return <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400">Cancelled</span>;
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Campaign Activities ({activities.length})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Structured sub-actions with designated leads and timelines.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setIsCreating(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition shadow-sm"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Add Activity</span>
          </button>
        )}
      </div>

      {/* Creation Modal / Inline Form */}
      {isCreating && (
        <form onSubmit={handleCreateActivity} className="p-4 rounded-xl border border-indigo-200 dark:border-indigo-900/50 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-indigo-100 dark:border-indigo-900/40">
            <span className="text-sm font-semibold text-indigo-950 dark:text-indigo-200">New Campaign Activity</span>
            <button type="button" onClick={() => setIsCreating(false)} className="text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          </div>

          {formError && (
            <div className="p-2.5 rounded-lg bg-red-50 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Night Heating Verification Walk"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Associated Action *</label>
              <select
                value={actionId}
                onChange={(e) => setActionId(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {COMMUNITY_ACTIONS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Description *</label>
              <textarea
                required
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Specific operational instructions..."
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Assigned Role *</label>
              <input
                type="text"
                required
                value={assignedRole}
                onChange={(e) => setAssignedRole(e.target.value)}
                placeholder="e.g. Security Marshal"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Target Participants</label>
              <input
                type="number"
                min={1}
                value={targetCount}
                onChange={(e) => setTargetCount(e.target.value)}
                placeholder="e.g. 25"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Start Date</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">End Date</label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition"
            >
              {isSubmitting ? "Creating..." : "Save Activity"}
            </button>
          </div>
        </form>
      )}

      {/* Activity Cards */}
      {activities.length === 0 ? (
        <div className="text-center py-8 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-500">
          No activities planned under this campaign yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {activities.map((act) => {
            const isTerminal = act.status === "completed" || act.status === "cancelled";

            return (
              <div
                key={act.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{act.title}</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">{act.description}</p>
                  </div>
                  {statusBadge(act.status)}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    <span>Role: <strong className="text-slate-700 dark:text-slate-300">{act.assignedRole}</strong></span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>{act.startDate} to {act.endDate}</span>
                  </div>

                  {act.targetParticipationCount && (
                    <div className="flex items-center gap-1.5 col-span-2">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>Target Participation: <strong>{act.targetParticipationCount} participants</strong></span>
                    </div>
                  )}
                </div>

                {/* State Transition Actions */}
                {canManage && !isTerminal && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-1.5 text-xs">
                    {act.status === "planned" && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(act.id, "ongoing")}
                        className="px-2 py-1 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-300 text-[11px] font-medium"
                      >
                        Start Ongoing
                      </button>
                    )}
                    {act.status === "ongoing" && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(act.id, "completed")}
                        className="px-2 py-1 rounded bg-purple-50 text-purple-700 hover:bg-purple-100 dark:bg-purple-950/40 dark:text-purple-300 text-[11px] font-medium"
                      >
                        Mark Completed
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleUpdateStatus(act.id, "cancelled")}
                      className="px-2 py-1 rounded bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 text-[11px]"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
