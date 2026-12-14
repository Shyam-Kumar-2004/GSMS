"use client";

import { Target } from "lucide-react";
import { Card } from "./ui/primitives";

interface TargetSummaryCardProps {
  title?: string;
  assignedTarget: number;
  achieved: number;
  stages: {
    sourced: number;
    submitted?: number;
    interviewed: number;
    selected: number;
    offered?: number;
    joined: number;
    billed?: number;
  };
  onStageClick?: (stageKey: string) => void;
  headerActions?: React.ReactNode;
  className?: string;
}

export function TargetSummaryCard({
  title = "Target",
  assignedTarget,
  achieved,
  stages,
  onStageClick,
  headerActions,
  className = "",
}: TargetSummaryCardProps) {
  const remaining = Math.max(0, assignedTarget - achieved);
  const pct =
    assignedTarget > 0 ? Math.round((achieved / assignedTarget) * 1000) / 10 : null;

  const stageItems = [
    { key: "SOURCED", label: "Sourced", achieved: stages.sourced, target: assignedTarget },
    { key: "TO_BE_INTERVIEWED", label: "Submitted", achieved: stages.submitted ?? stages.sourced, target: assignedTarget },
    {
      key: "INTERVIEWED",
      label: "Interviewed",
      achieved: stages.interviewed,
      target: assignedTarget > 0 ? Math.max(1, Math.round(assignedTarget * 0.5)) : 0,
    },
    {
      key: "TO_BE_JOINED",
      label: "Selected",
      achieved: stages.selected,
      target: assignedTarget > 0 ? Math.max(1, Math.round(assignedTarget * 0.3)) : 0,
    },
    {
      key: "OFFERED",
      label: "Offered",
      achieved: stages.offered ?? stages.selected,
      target: assignedTarget > 0 ? Math.max(1, Math.round(assignedTarget * 0.25)) : 0,
    },
    {
      key: "JOINED",
      label: "Joined",
      achieved: stages.joined,
      target: assignedTarget,
    },
    {
      key: "BILLED",
      label: "Billed",
      achieved: stages.billed ?? 0,
      target: assignedTarget,
    },
  ];

  return (
    <Card className={`p-3.5 sm:p-4 space-y-3 overflow-visible ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-[#FFCB05]" />
          <h2 className="text-sm font-extrabold text-[#102840] dark:text-white uppercase tracking-wider">
            {title}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {headerActions}
          <span className="text-xs font-extrabold text-[#102840] dark:text-[#FFCB05] tabular-nums">
            {pct !== null ? `${pct}% Achieved` : "Target Unassigned"}
          </span>
        </div>
      </div>

      <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#102840] to-[#FFCB05] transition-all"
          style={{ width: `${Math.max(0, Math.min(100, pct ?? 0))}%` }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-left">
        <div>
          <span className="text-muted-foreground">Target: </span>
          <strong className="text-foreground tabular-nums">{assignedTarget}</strong>
        </div>
        <div>
          <span className="text-muted-foreground">Achieved: </span>
          <strong className="text-emerald-600 dark:text-emerald-400 tabular-nums">
            {achieved}
          </strong>
        </div>
        <div>
          <span className="text-muted-foreground">Remaining: </span>
          <strong className="text-amber-600 dark:text-[#FFCB05] tabular-nums">
            {remaining}
          </strong>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-1 border-t border-border">
        {stageItems.map((st) =>
          onStageClick ? (
            <button
              key={st.label}
              type="button"
              onClick={() => onStageClick(st.key)}
              className="rounded-xl bg-muted/40 border border-border px-3 py-2 text-center hover:border-[#FFCB05] hover:bg-[#FFCB05]/10 transition cursor-pointer"
              title={`View ${st.label} candidates`}
            >
              <div className="text-[10px] font-bold uppercase text-muted-foreground">
                {st.label}
              </div>
              <div className="text-sm font-extrabold text-[#102840] dark:text-white tabular-nums mt-0.5">
                {st.achieved}
                <span className="text-[11px] font-semibold text-muted-foreground">
                  /{st.target}
                </span>
              </div>
            </button>
          ) : (
            <div
              key={st.label}
              className="rounded-xl bg-muted/40 border border-border px-3 py-2 text-center"
            >
              <div className="text-[10px] font-bold uppercase text-muted-foreground">
                {st.label}
              </div>
              <div className="text-sm font-extrabold text-[#102840] dark:text-white tabular-nums mt-0.5">
                {st.achieved}
                <span className="text-[11px] font-semibold text-muted-foreground">
                  /{st.target}
                </span>
              </div>
            </div>
          )
        )}
      </div>
    </Card>
  );
}
