"use client";

import { useState } from "react";
import { CommunityRole, StorageMode } from "@/types/community-persistence";
import { DEMO_PERSONAS } from "@/lib/auth/demo-personas";
import {
  Shield,
  Database,
  UserCheck,
  Building2,
  ChevronDown,
  Info,
  CheckCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface CommunityPersistenceToolbarProps {
  activeRole: CommunityRole;
  activeCommunityName: string;
  storageMode: StorageMode;
  onSwitchPersona: (role: CommunityRole) => Promise<void>;
  isSwitching?: boolean;
}

export function CommunityPersistenceToolbar({
  activeRole,
  activeCommunityName,
  storageMode,
  onSwitchPersona,
  isSwitching = false,
}: CommunityPersistenceToolbarProps) {
  const [showPersonaMenu, setShowPersonaMenu] = useState(false);
  const persona = DEMO_PERSONAS[activeRole];

  const roleColors: Record<CommunityRole, string> = {
    owner: "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-800",
    organizer: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800",
    contributor: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
    viewer: "bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800/50 dark:text-slate-300 dark:border-slate-700",
  };

  return (
    <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
      {/* Community Info & Storage Badge */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-medium">
          <Building2 className="w-5 h-5 text-indigo-500" />
          <span>{activeCommunityName}</span>
        </div>

        <div
          className={cn(
            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border",
            storageMode === "durable_sqlite"
              ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
              : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800"
          )}
          title={
            storageMode === "durable_sqlite"
              ? "Campaigns and activities are persisted in SQLite relational database across restarts."
              : "Demo storage mode active."
          }
        >
          <Database className="w-3.5 h-3.5" />
          <span>{storageMode === "durable_sqlite" ? "Durable Database Storage" : "In-Memory Demo"}</span>
        </div>
      </div>

      {/* Persona & Role Switcher */}
      <div className="relative flex items-center gap-2">
        <div className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
          Active Persona:
        </div>

        <button
          type="button"
          onClick={() => setShowPersonaMenu(!showPersonaMenu)}
          disabled={isSwitching}
          className={cn(
            "inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all shadow-sm",
            roleColors[activeRole],
            "hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          )}
        >
          <Shield className="w-3.5 h-3.5" />
          <span>{persona.displayName}</span>
          <span className="font-semibold uppercase tracking-wider text-[10px]">({persona.role})</span>
          <ChevronDown className="w-3.5 h-3.5 opacity-70" />
        </button>

        {showPersonaMenu && (
          <div className="absolute right-0 top-full mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 p-2 space-y-1">
            <div className="px-3 py-2 text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
              Switch Verified Demo Persona (RBAC)
            </div>

            {(["owner", "organizer", "contributor", "viewer"] as CommunityRole[]).map((r) => {
              const p = DEMO_PERSONAS[r];
              const isSelected = r === activeRole;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={async () => {
                    setShowPersonaMenu(false);
                    await onSwitchPersona(r);
                  }}
                  className={cn(
                    "w-full text-left px-3 py-2 rounded-lg text-xs transition-colors flex items-start justify-between gap-2",
                    isSelected
                      ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium"
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  )}
                >
                  <div>
                    <div className="font-semibold flex items-center gap-1.5">
                      {p.displayName}
                      <span className="text-[10px] uppercase font-bold text-slate-500">[{p.role}]</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">{p.description}</div>
                  </div>
                  {isSelected && <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
