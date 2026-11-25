"use client";

import { useEffect, useState } from "react";
import { CommunityMembership, CommunityRole } from "@/types/community-persistence";
import { Users, Shield, CheckCircle, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

interface CommunityMembersViewProps {
  communityId: string;
  userRole: CommunityRole;
}

export function CommunityMembersView({ communityId, userRole }: CommunityMembersViewProps) {
  const [members, setMembers] = useState<CommunityMembership[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  const fetchMembers = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/community/memberships");
      if (!res.ok) throw new Error("Failed to load members.");
      const data = await res.json();
      setMembers(data.members || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMembers();
  }, [communityId]);

  const handleRoleChange = async (userId: string, newRole: CommunityRole) => {
    setUpdatingUserId(userId);
    try {
      const res = await fetch("/api/community/memberships", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ communityId, userId, role: newRole }),
      });

      if (!res.ok) {
        const data = await res.json();
        alert(data.error || "Failed to assign role.");
        return;
      }

      await fetchMembers();
    } catch (err) {
      console.error("Error updating role:", err);
    } finally {
      setUpdatingUserId(null);
    }
  };

  const isOwner = userRole === "owner";

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8 text-slate-500 text-xs">
        <RefreshCw className="w-4 h-4 animate-spin mr-2" />
        Loading community members and roles...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Community Members & Access ({members.length})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Role-based access control (Owner, Organizer, Contributor, Viewer).
          </p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 font-medium border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-2.5 px-3">Member</th>
              <th className="py-2.5 px-3">Email</th>
              <th className="py-2.5 px-3">Role</th>
              {isOwner && <th className="py-2.5 px-3 text-right">Manage Role</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
            {members.map((m) => (
              <tr key={m.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">
                  {m.displayName || m.userId}
                </td>
                <td className="py-2.5 px-3 text-slate-500">{m.userEmail || m.userId}</td>
                <td className="py-2.5 px-3">
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider",
                      m.role === "owner" && "bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300",
                      m.role === "organizer" && "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
                      m.role === "contributor" && "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
                      m.role === "viewer" && "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400"
                    )}
                  >
                    {m.role}
                  </span>
                </td>
                {isOwner && (
                  <td className="py-2.5 px-3 text-right">
                    <select
                      value={m.role}
                      disabled={updatingUserId === m.userId}
                      onChange={(e) => handleRoleChange(m.userId, e.target.value as CommunityRole)}
                      className="px-2 py-1 text-[11px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="owner">Owner</option>
                      <option value="organizer">Organizer</option>
                      <option value="contributor">Contributor</option>
                      <option value="viewer">Viewer</option>
                    </select>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
