"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, X } from "lucide-react";
import type { RecruiterPerformanceSummary } from "@/lib/performance";

export interface RankedRecruiter extends RecruiterPerformanceSummary {
  strikeRatePct: number;
}

interface InteractiveRecruiterCardProps {
  recruiter: RankedRecruiter;
  rankIdx: number;
  activePresetLabel: string;
  failedAvatar: boolean;
  onAvatarError: (userId: string) => void;
  onSelect: (recruiter: RecruiterPerformanceSummary) => void;
}

function formatAchievementRate(achieved: number, target: number): { label: string; pct: number | null } {
  if (target <= 0) return { label: "—", pct: null };
  const pct = Math.round((achieved / target) * 1000) / 10;
  return { label: `${pct}%`, pct };
}

export function InteractiveRecruiterCard({
  recruiter: r,
  rankIdx,
  failedAvatar,
  onAvatarError,
  onSelect,
}: InteractiveRecruiterCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const expandedRef = useRef<HTMLDivElement | null>(null);
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [mounted, setMounted] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [visible, setVisible] = useState(false);
  const [isTouchInteraction, setIsTouchInteraction] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (openTimerRef.current) clearTimeout(openTimerRef.current);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const openCard = useCallback((immediate = false) => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    const triggerOpen = () => {
      setExpanded(true);
      requestAnimationFrame(() => setVisible(true));
    };
    if (immediate) {
      triggerOpen();
    } else {
      openTimerRef.current = setTimeout(triggerOpen, 280);
    }
  }, []);

  const scheduleClose = useCallback(() => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setVisible(false);
      setTimeout(() => setExpanded(false), 320);
    }, 220);
  }, []);

  const closeImmediately = useCallback(() => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setVisible(false);
    setExpanded(false);
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeImmediately();
    };
    const onPointerDownOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !cardRef.current?.contains(target) &&
        !expandedRef.current?.contains(target)
      ) {
        closeImmediately();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDownOutside);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDownOutside);
    };
  }, [expanded, closeImmediately]);

  const initials = useMemo(
    () =>
      r.fullName
        .split(" ")
        .map((p) => p[0])
        .join("")
        .slice(0, 2)
        .toUpperCase(),
    [r.fullName]
  );

  const pct = Math.min(100, Math.max(0, r.targetAchievementPct ?? 0));
  const radius = 17;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;
  const isTop = rankIdx === 0;

  const timelineRows = useMemo(() => r.timelineBreakdown ?? [], [r.timelineBreakdown]);

  const handleCardClick = () => {
    const prefersTouch =
      isTouchInteraction ||
      (typeof window !== "undefined" && window.matchMedia("(hover: none)").matches);

    if (prefersTouch && !expanded) {
      openCard();
      return;
    }
    closeImmediately();
    onSelect(r);
  };

  return (
    <>
      <div
        ref={cardRef}
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onTouchStart={() => setIsTouchInteraction(true)}
        onMouseEnter={() => {
          setIsTouchInteraction(false);
          openCard(false);
        }}
        onMouseLeave={scheduleClose}
        onFocus={() => openCard(true)}
        onBlur={(e) => {
          const next = e.relatedTarget as Node | null;
          if (!expandedRef.current?.contains(next) && !cardRef.current?.contains(next)) {
            scheduleClose();
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (!expanded) {
              openCard();
            } else {
              closeImmediately();
              onSelect(r);
            }
          }
        }}
        onClick={handleCardClick}
        className="group rounded-2xl bg-white dark:bg-slate-900 p-3 shadow-card hover:shadow-float transition-all cursor-pointer space-y-2 focus:outline-none focus:ring-2 focus:ring-[#FFCB05]"
      >
        {/* Compact Top Row: Avatar + Name + Circular SVG Gauge */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative w-9 h-9 rounded-xl bg-[#102840] text-[#FFCB05] font-extrabold text-xs flex items-center justify-center overflow-hidden shrink-0 border-2 border-[#FFCB05]">
              {!failedAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/profile/avatar?userId=${r.userId}`}
                  alt={r.fullName}
                  onError={() => onAvatarError(r.userId)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span>{initials}</span>
              )}
              <span
                className={`absolute -bottom-0.5 -right-0.5 px-1 py-0 rounded-tl-md text-[8px] font-extrabold ${
                  isTop ? "bg-[#FFCB05] text-[#102840]" : "bg-[#102840] text-white"
                }`}
              >
                #{rankIdx + 1}
              </span>
            </div>
            <div className="min-w-0">
              <div className="font-extrabold text-xs text-[#102840] dark:text-white leading-snug break-words">
                {r.fullName}
              </div>
              <div className="text-[10px] text-slate-500 leading-snug break-words">
                {r.employeeCode} · {r.teamName}
              </div>
            </div>
          </div>

          {/* Compact Circular Target Achievement Gauge */}
          <div className="relative w-10 h-10 shrink-0 flex items-center justify-center">
            <svg className="w-10 h-10 -rotate-90" viewBox="0 0 44 44">
              <circle
                cx="22"
                cy="22"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="4"
                className="text-slate-200 dark:text-slate-800"
              />
              <circle
                cx="22"
                cy="22"
                r={radius}
                fill="none"
                stroke="#FFCB05"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <span className="absolute text-[9.5px] font-extrabold text-[#102840] dark:text-[#FFCB05] tabular-nums">
              {r.targetAchievementPct !== null ? `${Math.round(r.targetAchievementPct)}%` : "—"}
            </span>
          </div>
        </div>

        {/* Compact Key Highlights (Target, Achieved, Strike Rate — No Conversion) */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 px-2 py-2 border border-slate-200/70 dark:border-slate-700">
            <div className="text-[10px] font-bold uppercase text-slate-500">Target</div>
            <div className="text-sm font-extrabold text-[#102840] dark:text-white tabular-nums mt-0.5">
              {r.assignedTarget}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 px-2 py-2 border border-slate-200/70 dark:border-slate-700">
            <div className="text-[10px] font-bold uppercase text-slate-500">Achieved</div>
            <div className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
              {r.joined}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 px-2 py-2 border border-slate-200/70 dark:border-slate-700">
            <div className="text-[10px] font-bold uppercase text-slate-500">Strike Rate</div>
            <div className="text-sm font-extrabold text-[#102840] dark:text-[#FFCB05] tabular-nums mt-0.5">
              {r.strikeRatePct}%
            </div>
          </div>
        </div>

        {/* Full-Text 5-Stage Funnel Strip */}
        <div className="grid grid-cols-5 gap-1 pt-1.5 border-t border-slate-100 dark:border-slate-800 text-center text-[10px]">
          <div>
            <div className="font-extrabold text-[#102840] dark:text-white tabular-nums">{r.sourced}</div>
            <div className="text-slate-500 text-[9.5px] font-medium">Sourced</div>
          </div>
          <div>
            <div className="font-extrabold text-[#102840] dark:text-white tabular-nums">{r.interviewed}</div>
            <div className="text-slate-500 text-[9.5px] font-medium">Interviewed</div>
          </div>
          <div>
            <div className="font-extrabold text-[#102840] dark:text-white tabular-nums">{r.toBeJoined}</div>
            <div className="text-slate-500 text-[9.5px] font-medium">Selected</div>
          </div>
          <div>
            <div className="font-extrabold text-[#102840] dark:text-[#FFCB05] tabular-nums">{r.joined}</div>
            <div className="text-slate-500 text-[9.5px] font-medium">Joined</div>
          </div>
          <div>
            <div className="font-extrabold text-[#102840] dark:text-[#FFCB05] tabular-nums">{r.billed}</div>
            <div className="text-slate-500 text-[9.5px] font-medium">Billed</div>
          </div>
        </div>
      </div>

      {/* Hover / Tap Expanded Detail Card — Always Centered in Viewport */}
      {mounted &&
        expanded &&
        createPortal(
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 pointer-events-none">
            <div
              ref={expandedRef}
              onMouseEnter={() => openCard(true)}
              onMouseLeave={scheduleClose}
              className={`pointer-events-auto relative w-full max-w-[680px] max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-4 sm:p-5 transition-all duration-500 ease-out ${
                visible ? "opacity-100 scale-100" : "opacity-0 scale-95 pointer-events-none"
              }`}
            >
              {/* Close button */}
              <button
                type="button"
                onClick={closeImmediately}
                aria-label="Close expanded performance card"
                className="absolute top-3 right-3 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 sm:hidden"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex flex-col sm:flex-row gap-4 items-stretch">
                {/* Left: Larger Recruiter Portrait + Identity */}
                <div className="w-full sm:w-44 shrink-0 flex flex-row sm:flex-col items-center sm:items-start gap-3 sm:gap-2.5 border-b sm:border-b-0 sm:border-r border-slate-200 dark:border-slate-800 pb-3 sm:pb-0 sm:pr-4">
                  <div className="relative w-20 h-24 sm:w-36 sm:h-40 rounded-2xl bg-[#102840] text-[#FFCB05] font-extrabold text-xl flex items-center justify-center overflow-hidden border-2 border-[#FFCB05] shadow-md shrink-0">
                    {!failedAvatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/api/profile/avatar?userId=${r.userId}`}
                        alt={r.fullName}
                        onError={() => onAvatarError(r.userId)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{initials}</span>
                    )}
                    <span
                      className={`absolute bottom-0 right-0 px-2 py-0.5 rounded-tl-lg text-[10px] font-extrabold ${
                        isTop ? "bg-[#FFCB05] text-[#102840]" : "bg-[#102840]/90 text-white"
                      }`}
                    >
                      #{rankIdx + 1}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 sm:w-full text-left">
                    <div className="text-sm font-extrabold text-[#102840] dark:text-white leading-snug break-words">
                      {r.fullName}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 break-words">
                      {r.employeeCode} · {r.designation}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 break-words">
                      {r.teamName.toLowerCase().includes("stanco")
                        ? r.teamName
                        : `${r.teamName} · Stanco General Staffing`}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        closeImmediately();
                        onSelect(r);
                      }}
                      className="mt-2.5 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#102840] text-white hover:bg-[#193b5c] text-[11px] font-bold transition-colors cursor-pointer"
                    >
                      Full Breakdown
                      <ArrowRight className="w-3 h-3 text-[#FFCB05]" />
                    </button>
                  </div>
                </div>

                {/* Right: 8-Timeline Performance Table */}
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div className="text-xs font-extrabold text-[#102840] dark:text-[#FFCB05] uppercase tracking-wider mb-1.5 text-left">
                    Timeline Performance
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                    <table className="w-full text-xs">
                      <thead className="bg-[#102840] text-white">
                        <tr>
                          <th className="px-3 py-2 text-left font-bold">Timeline</th>
                          <th className="px-3 py-2 text-right font-bold">Target</th>
                          <th className="px-3 py-2 text-right font-bold">Achieved</th>
                          <th className="px-3 py-2 text-right font-bold">Strike Rate</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {timelineRows.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-3 py-5 text-center text-slate-400">
                              No reporting activity available.
                            </td>
                          </tr>
                        ) : (
                          timelineRows.map((row) => {
                            const rate = formatAchievementRate(row.achieved, row.target);
                            const rateColor =
                              rate.pct === null
                                ? "text-slate-400"
                                : rate.pct >= 100
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : rate.pct >= 50
                                    ? "text-amber-600 dark:text-amber-400"
                                    : "text-[#102840] dark:text-slate-200";
                            return (
                              <tr
                                key={row.key}
                                className={
                                  row.key === "today" || row.key === "week"
                                    ? "bg-amber-50/40 dark:bg-amber-950/15"
                                    : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                                }
                              >
                                <td className="px-3 py-1.5 text-left font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                                  {row.timeline}
                                </td>
                                <td className="px-3 py-1.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                                  {row.target}
                                </td>
                                <td className="px-3 py-1.5 text-right tabular-nums font-bold text-[#102840] dark:text-white">
                                  {row.achieved}
                                </td>
                                <td className={`px-3 py-1.5 text-right tabular-nums font-extrabold ${rateColor}`}>
                                  {rate.label}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
