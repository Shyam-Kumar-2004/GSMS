"use client";

import { HeaderProfileAvatar } from "./header-profile-avatar";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Filter,
  Gift,
  Receipt,
  Target,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { BusinessHeadAnalyticsData } from "@/lib/business-head-analytics";
import { TablePagination } from "./table-pagination";
import { TargetSummaryCard } from "./target-summary-card";
import { StatDrilldownModal, type StatDrilldownData } from "./stat-drilldown-modal";
import { Card, KpiCard } from "./ui/primitives";

export function BusinessHeadClient({
  userName,
  data,
}: {
  userName: string;
  data: BusinessHeadAnalyticsData;
}) {
  const router = useRouter();
  const { overview, startDate, endDate, activePreset, selectedYear } = data;

  // Consolidated Filter Dropdown state inside Business Head Overview
  const [filterOpen, setFilterOpen] = useState(false);
  const [clientPage, setClientPage] = useState(1);
  const [drilldown, setDrilldown] = useState<StatDrilldownData | null>(null);
  const [draftYear, setDraftYear] = useState<number>(selectedYear);
  const [draftPreset, setDraftPreset] = useState<string>(activePreset || "today");
  const [draftStart, setDraftStart] = useState<string>(startDate);
  const [draftEnd, setDraftEnd] = useState<string>(endDate);

  const currentYear = new Date().getFullYear();
  const years = [currentYear - 1, currentYear, currentYear + 1];

  const applyFilter = () => {
    const params = new URLSearchParams();
    params.set("year", String(draftYear));
    if (draftPreset === "custom" && draftStart && draftEnd) {
      params.set("start_date", draftStart);
      params.set("end_date", draftEnd);
    } else if (draftPreset && draftPreset !== "custom") {
      params.set("preset", draftPreset);
    }
    setFilterOpen(false);
    router.push(`/business-head?${params.toString()}`);
  };

  const resetFilter = () => {
    setDraftYear(currentYear);
    setDraftPreset("today");
    setFilterOpen(false);
    router.push("/business-head");
  };

  const quotaPct =
    overview.totalTarget > 0
      ? Math.round((overview.achieved / overview.totalTarget) * 1000) / 10
      : 0;

  const sortedRecruiters = [...data.recruiterPerformance].sort(
    (a, b) => b.joined - a.joined || b.sourced - a.sourced
  );

  const totals = sortedRecruiters.reduce(
    (acc, r) => ({
      sourced: acc.sourced + r.sourced,
      submitted: acc.submitted + r.submitted,
      interviews: acc.interviews + r.interviews,
      toBeJoined: acc.toBeJoined + r.toBeJoined,
      offered: acc.offered + r.offered,
      joined: acc.joined + r.joined,
      billed: acc.billed + r.billed,
    }),
    { sourced: 0, submitted: 0, interviews: 0, toBeJoined: 0, offered: 0, joined: 0, billed: 0 }
  );

  const allActiveClients = [...data.clientPerformance]
    .filter((c) => c.status !== "CLOSED" && c.openings > 0)
    .sort((a, b) => b.openings - a.openings || b.joined - a.joined);

  const pendingBilling = Math.max(0, overview.joined - overview.billed);

  return (
    <div className="space-y-4">
      {/* Executive Header + Consolidated Single Filter Icon Dropdown */}
      <Card className="overflow-visible">
        <div className="bg-[#102840] rounded-2xl px-5 py-3.5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <HeaderProfileAvatar name={userName} />
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#FFCB05]">
                STANCO SOLUTIONS &middot; EXECUTIVE DASHBOARD
              </div>
              <h2 className="text-xl font-extrabold mt-0.5">Business Head Overview</h2>
              <p className="text-xs text-slate-300 mt-0.5">
                {userName}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-3 py-1.5 rounded-full bg-white/10 border border-white/15 font-semibold">
              {overview.activeManagers} Managers &middot; {overview.activeRecruiters}/
              {overview.totalRecruiters} Active Recruiters
            </span>

            {/* Single Consolidated Filter Icon Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setDraftYear(selectedYear);
                  setDraftPreset(activePreset || "today");
                  setDraftStart(startDate);
                  setDraftEnd(endDate);
                  setFilterOpen((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white/10 text-white border border-white/20 hover:bg-white/20 hover:border-[#FFCB05] text-xs font-semibold cursor-pointer transition"
              >
                <Filter className="w-3.5 h-3.5 text-[#FFCB05]" />
                <span>Filter</span>
                {activePreset && activePreset !== "today" && (
                  <span className="px-1.5 py-0.2 rounded-full bg-[#FFCB05] text-[#102840] text-[10px] font-extrabold uppercase">
                    {activePreset.replace("_", " ")}
                  </span>
                )}
              </button>

              {filterOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-2xl p-4 z-50 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-700">
                    <span className="text-xs font-extrabold uppercase tracking-wider">
                      Filter Period (Q1–Q4 / Date Range)
                    </span>
                    <button
                      type="button"
                      onClick={() => setFilterOpen(false)}
                      className="text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-1">
                          Year
                        </label>
                        <select
                          value={draftYear}
                          onChange={(e) => setDraftYear(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        >
                          {years.map((y) => (
                            <option key={y} value={y}>
                              {y}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-1">
                          Preset
                        </label>
                        <select
                          value={draftPreset}
                          onChange={(e) => setDraftPreset(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        >
                          <option value="today">Today</option>
                          <option value="yesterday">Yesterday</option>
                          <option value="this_week">This Week</option>
                          <option value="last_week">Last Week</option>
                          <option value="this_month">This Month</option>
                          <option value="last_month">Last Month</option>
                          <option value="q1">Q1 (Jan–Mar)</option>
                          <option value="q2">Q2 (Apr–Jun)</option>
                          <option value="q3">Q3 (Jul–Sep)</option>
                          <option value="q4">Q4 (Oct–Dec)</option>
                          <option value="this_year">This Year</option>
                          <option value="last_year">Last Year</option>
                          <option value="custom">Custom Range</option>
                        </select>
                      </div>
                    </div>

                    {draftPreset === "custom" && (
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-500 mb-1">
                            Start Date
                          </label>
                          <input
                            type="date"
                            value={draftStart}
                            onChange={(e) => setDraftStart(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-500 mb-1">
                            End Date
                          </label>
                          <input
                            type="date"
                            value={draftEnd}
                            onChange={(e) => setDraftEnd(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={resetFilter}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Clear Filter
                    </button>
                    <button
                      type="button"
                      onClick={applyFilter}
                      className="px-4 py-1.5 text-xs font-bold rounded-lg bg-[#FFCB05] text-[#102840] hover:bg-amber-400 cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <KpiCard
          label="Open Requisitions"
          value={overview.totalOpenings}
          subtext={`${overview.openReqsCount} open reqs`}
          icon={<Briefcase className="w-5 h-5" />}
          tone="navy"
          onClick={() =>
            setDrilldown({
              title: "Open Requisitions",
              value: overview.totalOpenings,
              subtitle: `${overview.openReqsCount} open client mandates`,
              formula: "Total open positions across all active client requirements.",
              columns: [
                { key: "name", label: "Client" },
                { key: "openReqs", label: "Open Reqs", align: "right" },
                { key: "openings", label: "Openings", align: "right" },
                { key: "joined", label: "Joined", align: "right" },
              ],
              rows: allActiveClients.map((c) => ({
                name: c.name,
                openReqs: c.openReqsCount,
                openings: c.openings,
                joined: c.joined,
              })),
              actionLabel: "Open Client Hub",
              onAction: () => router.push("/clients"),
            })
          }
        />
        <KpiCard
          label="SLA Overdue"
          value={overview.slaOverdue}
          subtext="Past deadline"
          icon={<Clock className="w-5 h-5" />}
          tone="amber"
          onClick={() =>
            setDrilldown({
              title: "SLA Overdue Requisitions",
              value: overview.slaOverdue,
              subtitle: "Open mandates past their target deadline",
              formula: "Count of OPEN job requirements whose deadline date is earlier than today.",
              actionLabel: "Inspect Requisitions",
              onAction: () => router.push("/clients"),
            })
          }
        />
        <KpiCard
          label="Offered"
          value={overview.offered}
          subtext="Awaiting DOJ"
          icon={<Gift className="w-5 h-5" />}
          tone="sky"
          onClick={() =>
            setDrilldown({
              title: "Offered Candidates",
              value: overview.offered,
              subtitle: `Active Period: ${activePreset}`,
              formula: "Candidates who received offers (OFFERED, JOINED, BILLED, or offeredAt populated) in the selected timeline.",
              columns: [
                { key: "name", label: "Recruiter" },
                { key: "offered", label: "Offered", align: "right" },
                { key: "joined", label: "Joined", align: "right" },
              ],
              rows: sortedRecruiters.map((r) => ({
                name: r.name,
                offered: r.offered,
                joined: r.joined,
              })),
              actionLabel: "View in Talent Directory",
              onAction: () =>
                router.push(`/candidates?start_date=${startDate}&end_date=${endDate}&preset=${activePreset}`),
            })
          }
        />
        <KpiCard
          label="Pending Billing"
          value={pendingBilling}
          subtext="Joined − Billed"
          icon={<Receipt className="w-5 h-5" />}
          tone="amber"
          onClick={() =>
            setDrilldown({
              title: "Pending Billing",
              value: pendingBilling,
              subtitle: "Joined placements awaiting client invoicing",
              formula: `Joined (${overview.joined}) − Billed (${overview.billed}).`,
              columns: [
                { key: "name", label: "Recruiter" },
                { key: "joined", label: "Joined", align: "right" },
                { key: "billed", label: "Billed", align: "right" },
              ],
              rows: sortedRecruiters.map((r) => ({
                name: r.name,
                joined: r.joined,
                billed: r.billed,
              })),
              actionLabel: "View Joined Candidates",
              onAction: () =>
                router.push(`/candidates?stage=JOINED&start_date=${startDate}&end_date=${endDate}&preset=${activePreset}`),
            })
          }
        />
        <KpiCard
          label="Quota Attainment"
          value={`${quotaPct}%`}
          subtext={`${overview.achieved}/${overview.totalTarget} target`}
          icon={<Target className="w-5 h-5" />}
          tone="emerald"
          onClick={() =>
            setDrilldown({
              title: "Organization Quota Attainment",
              value: `${quotaPct}%`,
              subtitle: `${overview.achieved} achieved of ${overview.totalTarget} target`,
              formula: `Achieved Joined (${overview.achieved}) ÷ Scaled Target (${overview.totalTarget}) × 100.`,
              columns: [
                { key: "name", label: "Recruiter" },
                { key: "target", label: "Target", align: "right" },
                { key: "joined", label: "Achieved", align: "right" },
                { key: "pct", label: "Strike Rate", align: "right" },
              ],
              rows: sortedRecruiters.map((r) => ({
                name: r.name,
                target: r.target,
                joined: r.joined,
                pct: `${r.achievementPct}%`,
              })),
            })
          }
        />
      </div>

      {/* Team Quota Attainment (Above Recruiter Performance) */}
      <TargetSummaryCard
        title="Team Target"
        assignedTarget={overview.totalTarget}
        achieved={overview.achieved}
        stages={{
          sourced: overview.sourced,
          submitted: overview.submitted,
          interviewed: overview.interviewed,
          selected: overview.toBeJoined,
          offered: overview.offered,
          joined: overview.joined,
          billed: overview.billed,
        }}
        onStageClick={(stageKey) =>
          router.push(
            `/candidates?stage=${stageKey}&start_date=${startDate}&end_date=${endDate}&preset=${activePreset}`
          )
        }
      />

      {/* Recruiter Performance Table (7-Stage Lifecycle) */}
      <Card className="overflow-hidden">
        <div className="px-4 py-3 flex items-center justify-between border-b border-border">
          <div>
            <h3 className="text-sm font-bold text-foreground">Recruiter Performance</h3>
            <p className="text-xs text-muted-foreground">
              Full recruitment lifecycle breakdown across recruiters
            </p>
          </div>
          <span className="text-xs font-semibold text-muted-foreground">
            {sortedRecruiters.length} Recruiters
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#102840] text-white text-[11px] uppercase tracking-wider">
                <th className="text-left px-4 py-2.5 font-bold text-[#FFCB05]">Recruiter</th>
                <th className="text-right px-3 py-2.5 font-bold">Sourced</th>
                <th className="text-right px-3 py-2.5 font-bold">Submitted</th>
                <th className="text-right px-3 py-2.5 font-bold">Interviewed</th>
                <th className="text-right px-3 py-2.5 font-bold">Selected</th>
                <th className="text-right px-3 py-2.5 font-bold">Offered</th>
                <th className="text-right px-3 py-2.5 font-bold">Joined</th>
                <th className="text-right px-4 py-2.5 font-bold">Billed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sortedRecruiters.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center text-muted-foreground">
                    No recruiter activity recorded for this period.
                  </td>
                </tr>
              ) : (
                sortedRecruiters.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/40 transition-colors">
                    <td className="px-4 py-2.5 font-semibold text-foreground">
                      <div className="flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded-full bg-[#102840] text-[#FFCB05] flex items-center justify-center text-[11px] font-extrabold shrink-0">
                          {r.name.charAt(0).toUpperCase()}
                        </span>
                        <span className="truncate">{r.name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-bold text-foreground">{r.sourced}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-bold text-sky-600 dark:text-sky-400">{r.submitted}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-bold text-foreground">{r.interviews}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-bold text-indigo-600 dark:text-indigo-400">{r.toBeJoined}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-bold text-purple-600 dark:text-purple-400">{r.offered}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-bold text-emerald-600 dark:text-emerald-400">{r.joined}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-bold text-amber-600 dark:text-amber-400">{r.billed}</td>
                  </tr>
                ))
              )}
            </tbody>
            {sortedRecruiters.length > 0 && (
              <tfoot>
                <tr className="bg-muted/60 border-t border-border font-extrabold text-foreground">
                  <td className="px-4 py-2.5">Total</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{totals.sourced}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-sky-600 dark:text-sky-400">{totals.submitted}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{totals.interviews}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-indigo-600 dark:text-indigo-400">{totals.toBeJoined}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-purple-600 dark:text-purple-400">{totals.offered}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-emerald-600 dark:text-emerald-400">{totals.joined}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-amber-600 dark:text-amber-400">{totals.billed}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>

      {/* Client Fill Rate & Mandate Fulfilment */}
      <Card className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-[#102840] dark:text-[#FFCB05]" />
              Client Mandate Fulfilment
            </h3>
            <p className="text-xs text-muted-foreground">
              Active client openings vs. confirmed joinings
            </p>
          </div>
          <span className="text-xs font-semibold text-muted-foreground">
            {overview.activeClients} Active Clients
          </span>
        </div>

        {allActiveClients.length === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">
            No active client mandates found.
          </p>
        ) : (
          (() => {
            const visibleClients = allActiveClients.slice((clientPage - 1) * 8, clientPage * 8);
            const gridColsClass =
              visibleClients.length === 1
                ? "grid-cols-1"
                : visibleClients.length === 2
                  ? "grid-cols-1 sm:grid-cols-2"
                  : visibleClients.length === 3
                    ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                    : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";
            return (
              <>
                <div className={`grid ${gridColsClass} gap-3`}>
                  {visibleClients.map((c) => {
                    const pct = Math.min(100, Math.max(0, c.fillRatePct));
                    return (
                      <div key={c.id} className="rounded-xl bg-muted/40 p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-foreground truncate">{c.name}</span>
                          <span className="shrink-0 tabular-nums font-bold text-[#102840] dark:text-[#FFCB05]">
                            {c.joined}/{c.openings} ({c.fillRatePct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#102840] to-[#FFCB05] transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                          <span>{c.openReqsCount} open reqs</span>
                          <span>Balance: {c.balance}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <TablePagination
                  page={clientPage}
                  pageSize={8}
                  totalItems={allActiveClients.length}
                  onPageChange={setClientPage}
                  className="mt-3 rounded-xl border border-border/60"
                />
              </>
            );
          })()
        )}
      </Card>

      {/* Billing & Delivery Health (Bottom) */}
      <Card className="p-4 flex flex-col justify-between gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#102840] dark:text-[#FFCB05]" />
              Billing &amp; Delivery Health
            </h3>
            <p className="text-xs text-muted-foreground">
              Joined vs. Billed trend ({selectedYear}) &amp; dropout risk
            </p>
          </div>
          {overview.absconded > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="w-3 h-3" />
              {overview.absconded} Absconded
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div className="rounded-lg bg-muted/50 px-2 py-1.5">
            <div className="text-[10px] font-semibold uppercase text-muted-foreground">Offered</div>
            <div className="text-sm font-extrabold tabular-nums text-foreground">{overview.offered}</div>
          </div>
          <div className="rounded-lg bg-emerald-500/10 px-2 py-1.5">
            <div className="text-[10px] font-semibold uppercase text-emerald-700 dark:text-emerald-300">Joined</div>
            <div className="text-sm font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">{overview.joined}</div>
          </div>
          <div className="rounded-lg bg-amber-500/10 px-2 py-1.5">
            <div className="text-[10px] font-semibold uppercase text-amber-700 dark:text-amber-300">Pending Bill</div>
            <div className="text-sm font-extrabold tabular-nums text-amber-700 dark:text-amber-300">{pendingBilling}</div>
          </div>
          <div className="rounded-lg bg-rose-500/10 px-2 py-1.5">
            <div className="text-[10px] font-semibold uppercase text-rose-700 dark:text-rose-300">Dropout Risk</div>
            <div className="text-sm font-extrabold tabular-nums text-rose-700 dark:text-rose-300">{overview.absconded}</div>
          </div>
        </div>

        <div className="h-[180px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.monthlyTrend} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
              <defs>
                <linearGradient id="bhJoinedGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="bhBilledGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#FFCB05" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#FFCB05" stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} strokeOpacity={0.2} />
              <XAxis dataKey="month" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  borderRadius: "10px",
                  fontSize: "12px",
                  border: "1px solid rgba(16,40,64,0.15)",
                }}
              />
              <Area
                type="monotone"
                dataKey="joined"
                name="Joined"
                stroke="#10B981"
                strokeWidth={2}
                fill="url(#bhJoinedGrad)"
              />
              <Area
                type="monotone"
                dataKey="billed"
                name="Billed"
                stroke="#D99B00"
                strokeWidth={2}
                fill="url(#bhBilledGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <StatDrilldownModal data={drilldown} onClose={() => setDrilldown(null)} />
    </div>
  );
}
