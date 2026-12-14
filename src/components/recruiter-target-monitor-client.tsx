"use client";

import { TablePagination } from "./table-pagination";
import { TargetSummaryCard } from "./target-summary-card";
import { ExportPreviewModal, type ExportPreviewData } from "./export-preview-modal";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Briefcase,
  Building2,
  Download,
  FileSpreadsheet,
  Filter,
  Loader2,
  MapPin,
  Phone,
  Target,
  Users,
  X,
} from "lucide-react";
import type { RecruiterPerformanceSummary } from "@/lib/performance";
import { ReportBuilderModal } from "./report-builder-modal";
import { StatDrilldownModal, type StatDrilldownData } from "./stat-drilldown-modal";

const PRESETS = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "this_week", label: "This Week" },
  { key: "last_week", label: "Last Week" },
  { key: "this_month", label: "This Month" },
  { key: "last_month", label: "Last Month" },
  { key: "q1", label: "Q1 (Jan – Mar)" },
  { key: "q2", label: "Q2 (Apr – Jun)" },
  { key: "q3", label: "Q3 (Jul – Sep)" },
  { key: "q4", label: "Q4 (Oct – Dec)" },
  { key: "this_quarter", label: "This Quarter" },
  { key: "this_year", label: "This Year" },
  { key: "last_year", label: "Last Year" },
  { key: "custom", label: "Custom Date Range" },
];

export function RecruiterTargetMonitorClient({
  userRole,
  userFullName,
  userEmail,
}: {
  userRole: string;
  userFullName: string;
  userEmail: string;
}) {
  const [preset, setPreset] = useState("today");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftPreset, setDraftPreset] = useState("today");
  const [draftFrom, setDraftFrom] = useState("");
  const [draftTo, setDraftTo] = useState("");
  const [rangeDates, setRangeDates] = useState({ from: "", to: "" });
  const [summary, setSummary] = useState<RecruiterPerformanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [reportOpen, setReportOpen] = useState(false);
  const [drilldown, setDrilldown] = useState<StatDrilldownData | null>(null);

  // Date-Wise Daily Performance table local filter
  const [tableFilterOpen, setTableFilterOpen] = useState(false);
  const [tableDateFrom, setTableDateFrom] = useState("");
  const [tableDateTo, setTableDateTo] = useState("");
  const [tableOnlyActive, setTableOnlyActive] = useState(false);
  const [draftTableDateFrom, setDraftTableDateFrom] = useState("");
  const [draftTableDateTo, setDraftTableDateTo] = useState("");
  const [draftTableOnlyActive, setDraftTableOnlyActive] = useState(false);

  // Recruiter Profile Image & Metadata
  const [avatarUrl] = useState<string | null>(`/api/profile/avatar?t=init`);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [profileMeta, setProfileMeta] = useState<{
    department: string;
    workLocation: string;
    teamName: string;
    reportingManager: string;
    phone: string;
    employeeCode: string;
  }>({
    department: "General Staffing",
    workLocation: "Chennai, India",
    teamName: "",
    reportingManager: "",
    phone: "",
    employeeCode: "",
  });

  useEffect(() => {
    let active = true;
    fetch("/api/profile")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.profile) return;
        setProfileMeta({
          department: data.profile.department || "General Staffing",
          workLocation: data.profile.workLocation || "Chennai, India",
          teamName: data.profile.teamName || "",
          reportingManager: data.profile.reportingManager || "",
          phone: data.profile.phone || "",
          employeeCode: data.profile.employeeCode || "",
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ scope: "self", preset });
      if (preset === "custom" && customFrom && customTo) {
        qs.set("from", customFrom);
        qs.set("to", customTo);
      }
      const res = await fetch(`/api/performance?${qs.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setRangeDates({ from: data.range?.from || "", to: data.range?.to || "" });
        setSummary(data.recruiters?.[0] ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, [preset, customFrom, customTo]);

  useEffect(() => {
    if (preset === "custom" && (!customFrom || !customTo)) return;
    loadData();
  }, [loadData, preset, customFrom, customTo]);

  const initials = userFullName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleExport = async (
    format: "xlsx" | "csv",
    overrideFrom?: string,
    overrideTo?: string
  ) => {
    const exportFrom = overrideFrom || rangeDates.from;
    const exportTo = overrideTo || rangeDates.to;
    const res = await fetch("/api/reports/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source: "recruiter_performance",
        format,
        dateFrom: exportFrom,
        dateTo: exportTo,
      }),
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `stanco_target_monitor_${exportFrom || "report"}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredDailyRows = useMemo(() => {
    const rows = summary?.dailyRows || [];
    return rows.filter((row) => {
      if (tableDateFrom && row.date < tableDateFrom) return false;
      if (tableDateTo && row.date > tableDateTo) return false;
      if (
        tableOnlyActive &&
        row.sourced === 0 &&
        row.toBeInterviewed === 0 &&
        row.interviewed === 0 &&
        row.toBeJoined === 0 &&
        row.joined === 0 &&
        row.billed === 0
      ) {
        return false;
      }
      return true;
    });
  }, [summary?.dailyRows, tableDateFrom, tableDateTo, tableOnlyActive]);

  // Show only the latest 5 records in the Date-Wise Daily Performance view table
  const [dailyPage, setDailyPage] = useState(1);
  const visibleDailyRows = useMemo(
    () =>
      filteredDailyRows.slice(
        (Math.min(dailyPage, Math.max(1, Math.ceil(filteredDailyRows.length / 5))) - 1) * 5,
        Math.min(dailyPage, Math.max(1, Math.ceil(filteredDailyRows.length / 5))) * 5
      ),
    [filteredDailyRows, dailyPage]
  );

  const hasTableFilter = Boolean(tableDateFrom || tableDateTo || tableOnlyActive);

  const [exportPreview, setExportPreview] = useState<ExportPreviewData | null>(null);
  const openExportPreview = (format: "xlsx" | "csv") => {
    setExportPreview({
      format,
      title: "Target Monitor — Daily Performance",
      headers: ["Date", "Sourced", "Submitted", "Interviewed", "Selected", "Joined", "Billed", "Target", "Strike Rate"],
      rows: filteredDailyRows.map((r) => [
        r.date,
        r.sourced,
        r.toBeInterviewed,
        r.interviewed,
        r.toBeJoined,
        r.joined,
        r.billed,
        r.target,
        r.target > 0 ? `${Math.round((r.joined / r.target) * 1000) / 10}%` : "—",
      ]),
    });
  };

  const pct = summary?.targetAchievementPct ?? 0;
  const activePresetLabel =
    preset === "custom"
      ? `${customFrom} → ${customTo}`
      : PRESETS.find((p) => p.key === preset)?.label || "This Week";

  return (
    <div className="space-y-3.5">
      {/* Row 1: Larger Aesthetic Profile Frame (Left) + Profile Details Bar (Right) */}
      <div className="flex flex-col sm:flex-row items-center sm:items-stretch gap-4">
        {/* Left: Larger Profile Image with Aesthetic STANCO Frame */}
        <div className="rounded-3xl bg-gradient-to-br from-[#102840] via-[#173a5e] to-[#0b1f33] p-2.5 border-2 border-[#FFCB05]/50 shadow-[0_12px_32px_rgba(16,40,64,0.28)] flex items-center justify-center shrink-0">
          <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-2xl bg-gradient-to-br from-[#FFCB05] to-amber-400 text-[#102840] font-extrabold text-3xl flex items-center justify-center border-[3px] border-[#FFCB05] shadow-[0_0_24px_rgba(255,203,5,0.42)] ring-4 ring-[#FFCB05]/20 overflow-hidden">
            {avatarUrl && !avatarFailed ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt={userFullName}
                onError={() => setAvatarFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span>{initials}</span>
            )}
          </div>
        </div>

        {/* Right: Dedicated Profile Details Bar */}
        <div className="flex-1 w-full rounded-2xl bg-gradient-to-r from-[#102840] via-[#133252] to-[#1a3f66] text-white px-5 py-4 shadow-lg border border-[#FFCB05]/25 flex flex-col justify-center min-w-0">
          <div className="min-w-0 text-left space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/10 border border-[#FFCB05]/40 text-[#FFCB05]">
                <Target className="w-3 h-3" />
                Target Monitor
              </span>
              <span className="font-mono text-xs text-stanco-gold font-semibold">
                {summary?.employeeCode || profileMeta.employeeCode || "REC"}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold truncate">
              {summary?.fullName || userFullName}
            </h1>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-200">
              <span className="inline-flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-[#FFCB05] shrink-0" />
                <span>{summary?.designation || "Recruiter"}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#FFCB05] shrink-0" />
                <span>Department: <strong className="text-white">{profileMeta.department}</strong></span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#FFCB05] shrink-0" />
                <span>Work Location: <strong className="text-white">{profileMeta.workLocation}</strong></span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-slate-300 pt-0.5">
              <span>{userEmail}</span>
              {profileMeta.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3 h-3 text-[#FFCB05]" />
                  {profileMeta.phone}
                </span>
              )}
              {profileMeta.teamName && (
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3 h-3 text-[#FFCB05]" />
                  Team: {profileMeta.teamName}
                </span>
              )}
              {profileMeta.reportingManager && (
                <span>
                  Reporting To: <strong className="text-white">{profileMeta.reportingManager}</strong>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Compact Action Bar Below */}
      <div className="rounded-xl bg-gradient-to-r from-[#102840] via-[#133252] to-[#1a3f66] text-white px-4 py-2.5 shadow-md border border-[#FFCB05]/20 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-200">
          <span className="font-semibold text-[#FFCB05]">Active Window:</span>
          <span className="font-bold text-white">{activePresetLabel}</span>
          {rangeDates.from && rangeDates.to && (
            <span className="text-[11px] text-slate-300 hidden sm:inline">
              ({rangeDates.from} to {rangeDates.to})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Filter Dropdown positioned directly BEFORE Excel */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setDraftPreset(preset);
                setDraftFrom(customFrom);
                setDraftTo(customTo);
                setFilterOpen((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 cursor-pointer"
            >
              <Filter className="w-3.5 h-3.5 text-stanco-gold" />
              <span>Filter: {activePresetLabel}</span>
            </button>

            {filterOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-2xl p-4 z-40 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-700">
                  <span className="text-xs font-extrabold uppercase tracking-wider">
                    Filter Period (Q1–Q4 / Date Range)
                  </span>
                  <button
                    type="button"
                    onClick={() => setFilterOpen(false)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">
                      Timeline Preset
                    </label>
                    <select
                      value={draftPreset}
                      onChange={(e) => setDraftPreset(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      {PRESETS.map((p) => (
                        <option key={p.key} value={p.key}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {draftPreset === "custom" && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-1">
                          From
                        </label>
                        <input
                          type="date"
                          value={draftFrom}
                          onChange={(e) => setDraftFrom(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-1">
                          To
                        </label>
                        <input
                          type="date"
                          value={draftTo}
                          onChange={(e) => setDraftTo(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => {
                      setPreset("today");
                      setCustomFrom("");
                      setCustomTo("");
                      setFilterOpen(false);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Clear Filter
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreset(draftPreset);
                      if (draftPreset === "custom") {
                        setCustomFrom(draftFrom);
                        setCustomTo(draftTo);
                      }
                      setFilterOpen(false);
                    }}
                    className="px-4 py-1.5 text-xs font-bold rounded-lg bg-stanco-gold text-stanco-navy hover:bg-amber-400"
                  >
                    Apply
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => openExportPreview("xlsx")}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-stanco-gold" />
            Excel
          </button>
          <button
            type="button"
            onClick={() => openExportPreview("csv")}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-stanco-gold text-stanco-navy hover:bg-amber-400"
          >
            Generate Report
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
          Computing date-wise target &amp; performance metrics...
        </div>
      ) : (
        <>
          {/* Performance Overview Cards (STANCO Outline Borders Only) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: "Sourced", value: summary?.sourced ?? 0, key: "sourced", tone: "text-[#102840] dark:text-white", formula: "Candidates sourced within the selected timeline." },
              { label: "Submitted", value: summary?.toBeInterviewed ?? 0, key: "toBeInterviewed", tone: "text-[#102840] dark:text-[#FFCB05]", formula: "Profiles submitted to clients for interview review." },
              { label: "Interviewed", value: summary?.interviewed ?? 0, key: "interviewed", tone: "text-[#102840] dark:text-white", formula: "Candidates who attended interviews in the selected timeline." },
              { label: "Selected", value: summary?.toBeJoined ?? 0, key: "toBeJoined", tone: "text-[#102840] dark:text-[#FFCB05]", formula: "Candidates selected / offered awaiting joining." },
              { label: "Joined", value: summary?.joined ?? 0, key: "joined", tone: "text-[#102840] dark:text-white", formula: "Active confirmed joiners (counts toward target achievement)." },
              { label: "Billed", value: summary?.billed ?? 0, key: "billed", tone: "text-[#102840] dark:text-[#FFCB05]", formula: "Joined placements invoiced to clients." },
            ].map((card) => (
              <button
                type="button"
                key={card.label}
                onClick={() =>
                  setDrilldown({
                    title: card.label,
                    value: card.value,
                    subtitle: `Active Period: ${activePresetLabel}`,
                    formula: card.formula,
                    columns: [
                      { key: "date", label: "Date" },
                      { key: "count", label: card.label, align: "right" },
                      { key: "target", label: "Daily Target", align: "right" },
                    ],
                    rows: (summary?.dailyRows || []).slice(0, 15).map((dr) => ({
                      date: dr.date,
                      count: (dr[card.key as keyof typeof dr] as number) ?? 0,
                      target: dr.target,
                    })),
                  })
                }
                className="text-left rounded-2xl bg-white dark:bg-slate-900 p-4 shadow-card hover:shadow-float hover:ring-2 hover:ring-[#FFCB05]/70 transition-all cursor-pointer"
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {card.label}
                </div>
                <div className={`text-2xl font-extrabold mt-1 tabular-nums ${card.tone}`}>{card.value}</div>
              </button>
            ))}
          </div>

          {/* Unified Target Summary Card */}
          <TargetSummaryCard
            title="Target"
            assignedTarget={summary?.assignedTarget ?? 0}
            achieved={summary?.achieved ?? 0}
            stages={{
              sourced: summary?.sourced ?? 0,
              submitted: summary?.sourced ?? 0,
              interviewed: summary?.interviewed ?? 0,
              selected: summary?.toBeJoined ?? 0,
              offered: summary?.toBeJoined ?? 0,
              joined: summary?.joined ?? 0,
              billed: summary?.billed ?? 0,
            }}
          />

          {/* 8-Timeline Breakdown Table (Today, Week, Month, Q1-Q4, Yearly) */}
          {summary && summary.timelineBreakdown && summary.timelineBreakdown.length > 0 && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 shadow-card overflow-hidden p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[#102840] dark:text-white flex items-center gap-2">
                  <Target className="w-4 h-4 text-[#FFCB05]" />
                  Timeline Performance
                </h3>
                <span className="text-[11px] font-semibold text-muted-foreground">
                  Joined vs. Target Breakdown
                </span>
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                <table className="w-full text-xs">
                  <thead className="bg-[#102840] text-white">
                    <tr>
                      <th className="px-4 py-2.5 text-left font-bold">Timeline</th>
                      <th className="px-4 py-2.5 text-right font-bold">Target</th>
                      <th className="px-4 py-2.5 text-right font-bold">Achieved</th>
                      <th className="px-4 py-2.5 text-right font-bold">Strike Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {summary.timelineBreakdown.map((row) => {
                      const sr = row.strikeRatePct ?? 0;
                      const srTone =
                        sr >= 100
                          ? "text-emerald-600 dark:text-emerald-400 font-extrabold"
                          : sr >= 75
                            ? "text-[#102840] dark:text-[#FFCB05] font-bold"
                            : "text-slate-700 dark:text-slate-200 font-bold";
                      return (
                        <tr
                          key={row.key}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                        >
                          <td className="px-4 py-2.5 font-bold text-[#102840] dark:text-white">
                            {row.timeline}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300 font-semibold">
                            {row.target}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums font-extrabold text-[#102840] dark:text-white">
                            {row.achieved}
                          </td>
                          <td className={`px-4 py-2.5 text-right tabular-nums ${srTone}`}>
                            {row.strikeRatePct !== null ? `${row.strikeRatePct}%` : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Date-Wise Daily Performance Table (Latest 5 Records + Filter + Report Generation) */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-visible">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-stanco-navy dark:text-white">
                  Date-Wise Daily Performance
                </h2>
                <span className="text-xs text-slate-500">
                  Showing latest {visibleDailyRows.length} of {filteredDailyRows.length} day(s)
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Table Filter Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftTableDateFrom(tableDateFrom);
                      setDraftTableDateTo(tableDateTo);
                      setDraftTableOnlyActive(tableOnlyActive);
                      setTableFilterOpen((v) => !v);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition cursor-pointer ${
                      hasTableFilter
                        ? "bg-stanco-navy text-white border-stanco-navy"
                        : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                    }`}
                  >
                    <Filter className="w-3.5 h-3.5 text-stanco-gold" />
                    <span>Filter</span>
                    {hasTableFilter && (
                      <span className="px-1.5 py-0.2 rounded-full bg-stanco-gold text-stanco-navy text-[10px] font-extrabold">
                        On
                      </span>
                    )}
                  </button>

                  {tableFilterOpen && (
                    <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-2xl p-4 z-40 space-y-3">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-700">
                        <span className="text-xs font-extrabold uppercase tracking-wider">
                          Filter Daily Performance
                        </span>
                        <button
                          type="button"
                          onClick={() => setTableFilterOpen(false)}
                          className="text-slate-400 hover:text-slate-600"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-500 mb-1">
                              Date From
                            </label>
                            <input
                              type="date"
                              value={draftTableDateFrom}
                              onChange={(e) => setDraftTableDateFrom(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-500 mb-1">
                              Date To
                            </label>
                            <input
                              type="date"
                              value={draftTableDateTo}
                              onChange={(e) => setDraftTableDateTo(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                            />
                          </div>
                        </div>

                        <label className="flex items-center gap-2 text-xs font-medium cursor-pointer pt-1">
                          <input
                            type="checkbox"
                            checked={draftTableOnlyActive}
                            onChange={(e) => setDraftTableOnlyActive(e.target.checked)}
                            className="w-3.5 h-3.5 rounded border-slate-300 text-stanco-navy"
                          />
                          <span>Only days with activity</span>
                        </label>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                        <button
                          type="button"
                          onClick={() => {
                            setTableDateFrom("");
                            setTableDateTo("");
                            setTableOnlyActive(false);
                            setDraftTableDateFrom("");
                            setDraftTableDateTo("");
                            setDraftTableOnlyActive(false);
                            setTableFilterOpen(false);
                          }}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Clear Filter
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTableDateFrom(draftTableDateFrom);
                            setTableDateTo(draftTableDateTo);
                            setTableOnlyActive(draftTableOnlyActive);
                            setTableFilterOpen(false);
                          }}
                          className="px-4 py-1.5 text-xs font-bold rounded-lg bg-stanco-gold text-stanco-navy hover:bg-amber-400"
                        >
                          Apply
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Report Generation Actions */}
                <button
                  type="button"
                  onClick={() => handleExport("xlsx", tableDateFrom || undefined, tableDateTo || undefined)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  Excel
                </button>
                <button
                  type="button"
                  onClick={() => handleExport("csv", tableDateFrom || undefined, tableDateTo || undefined)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <Download className="w-3.5 h-3.5 text-slate-500" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => setReportOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-stanco-gold text-stanco-navy hover:bg-amber-400"
                >
                  Generate Report
                </button>
              </div>
            </div>
            <div className="overflow-x-auto rounded-b-2xl">
              <table className="w-full text-xs">
                <thead className="bg-stanco-navy text-white">
                  <tr>
                    <th className="px-3 py-2.5 text-left font-bold">Date</th>
                    <th className="px-3 py-2.5 text-right font-bold">Sourced</th>
                    <th className="px-3 py-2.5 text-right font-bold">Submitted</th>
                    <th className="px-3 py-2.5 text-right font-bold">Interviewed</th>
                    <th className="px-3 py-2.5 text-right font-bold">Selected</th>
                    <th className="px-3 py-2.5 text-right font-bold">Joined</th>
                    <th className="px-3 py-2.5 text-right font-bold">Billed</th>
                    <th className="px-3 py-2.5 text-right font-bold">Daily Target</th>
                    <th className="px-3 py-2.5 text-right font-bold">Achievement %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {visibleDailyRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-3 py-6 text-center text-slate-400">
                        No daily performance records match the current filter.
                      </td>
                    </tr>
                  ) : (
                    visibleDailyRows.map((row) => (
                      <tr
                        key={row.date}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-3 py-2.5 font-mono font-semibold text-slate-700 dark:text-slate-200">
                          {row.date}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-stanco-navy dark:text-white">
                          {row.sourced}
                        </td>
                        <td className="px-3 py-2.5 text-right text-amber-600">{row.toBeInterviewed}</td>
                        <td className="px-3 py-2.5 text-right text-sky-600">{row.interviewed}</td>
                        <td className="px-3 py-2.5 text-right text-indigo-600">{row.toBeJoined}</td>
                        <td className="px-3 py-2.5 text-right font-semibold text-emerald-600">
                          {row.joined}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-amber-500">
                          {row.billed}
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-500">{row.target}</td>
                        <td className="px-3 py-2.5 text-right font-bold">
                          {row.achievementPct !== null ? `${row.achievementPct}%` : "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <TablePagination
              page={dailyPage}
              pageSize={5}
              totalItems={filteredDailyRows.length}
              onPageChange={setDailyPage}
            />
          </div>
        </>
      )}

      <ExportPreviewModal
        preview={exportPreview}
        onClose={() => setExportPreview(null)}
        onConfirmDownload={(fmt) => {
          setExportPreview(null);
          handleExport(fmt);
        }}
      />

      <ReportBuilderModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        defaultSource="recruiter_performance"
        userRole={userRole}
      />

      <StatDrilldownModal data={drilldown} onClose={() => setDrilldown(null)} />
    </div>
  );
}
