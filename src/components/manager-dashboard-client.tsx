"use client";

import { HeaderProfileAvatar } from "./header-profile-avatar";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Award,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  FileSpreadsheet,
  Filter,
  Gift,
  Handshake,
  Receipt,
  RotateCcw,
  Send,
  Settings2,
  Target,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button, Card, FormField, Input, KpiCard, Modal, Select } from "./ui/primitives";
import { cn } from "@/lib/utils";
import type { LifecycleStageMetric } from "@/lib/lifecycle";
import { TargetSummaryCard } from "./target-summary-card";
import { StatDrilldownModal, type StatDrilldownData } from "./stat-drilldown-modal";

interface MemberRow {
  id: string;
  name: string;
  employeeCode: string;
  isActive: boolean;
  submitted?: number;
  offered?: number;
  billed?: number;
  joined: number;
  selected: number;
  cvsSourced: number;
  interviews: number;
  target: number;
  monthlyTarget?: number;
  targetDate?: string | null;
  achievementPct: number;
  isSelectedFilter: boolean;
}

export function ManagerDashboardClient({
  managerName,
  department,
  startDate,
  endDate,
  activePreset,
  selectedYear,
  selectedMemberId,
  lifecycleStages,
  clients,
  referralConfig,
  incentiveConfig,
  recruitingOverview,
  sourcingChannelsOverview,
  summary,
  memberRows,
}: {
  managerName: string;
  department: string;
  startDate: string;
  endDate: string;
  activePreset: string;
  selectedYear: number;
  selectedMemberId: string | null;
  lifecycleStages: LifecycleStageMetric[];
  clients: Array<{ id: string; name: string }>;
  referralConfig: {
    eligibilityDaysAfterDoj: number;
    paymentAmount: number;
    currency: string;
    reminderLeadDays: number;
    isActive: boolean;
    notes: string;
  };
  incentiveConfig: {
    isActive: boolean;
    presetName: string;
    incentiveAmount: number;
    perExtraCandidate: number;
    currency: string;
    description: string;
  };
  recruitingOverview: {
    activeJobs: number;
    closedJobs?: number;
    totalOpenings: number;
    toBeInterviewed: number;
    interviewsScheduled: number;
    interviewsAttended: number;
    selected: number;
    joined: number;
    achieved?: number;
    billed: number;
    slaOverdue?: number;
    submitted?: number;
    offered?: number;
    absconded?: number;
    pendingBilling?: number;
  };
  sourcingChannelsOverview: {
    totalSourced: number;
    withAttachments: number;
    channels: Array<{ label: string; count: number }>;
  };
  summary: {
    totalRecruiters: number;
    activeRecruiters: number;
    vendorSourcing: number;
    pendingApprovals: number;
    approvedReports: number;
    returnedReports: number;
  };
  memberRows: MemberRow[];
}) {
  const router = useRouter();
  const [rangeStart, setRangeStart] = useState(startDate);
  const [rangeEnd, setRangeEnd] = useState(endDate);
  const [year, setYear] = useState(selectedYear);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftPreset, setDraftPreset] = useState(activePreset || "today");
  const [targetModalOpen, setTargetModalOpen] = useState(false);
  const [refModalOpen, setRefModalOpen] = useState(false);
  const [incModalOpen, setIncModalOpen] = useState(false);
  const [savingTarget, setSavingTarget] = useState(false);
  const [savingRefConfig, setSavingRefConfig] = useState(false);
  const [savingInc, setSavingInc] = useState(false);
  const [drilldown, setDrilldown] = useState<StatDrilldownData | null>(null);

  const todayLocalIso = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  })();

  function computeAutoPeriodEndDate(startIso: string, periodType: string): string {
    const [y, m, d] = startIso.split("-").map(Number);
    if (!y || !m || !d) return startIso;
    const dt = new Date(y, m - 1, d);
    if (periodType === "WEEKLY") {
      dt.setDate(dt.getDate() + 6);
    } else if (periodType === "MONTHLY") {
      dt.setMonth(dt.getMonth() + 1);
      dt.setDate(dt.getDate() - 1);
    }
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  }

  const PERIOD_TARGET_PRESETS: Record<
    string,
    { sourcingTarget: number; interviewTarget: number; selectionTarget: number }
  > = {
    DAILY: { sourcingTarget: 3, interviewTarget: 2, selectionTarget: 1 },
    WEEKLY: { sourcingTarget: 15, interviewTarget: 8, selectionTarget: 4 },
    MONTHLY: { sourcingTarget: 60, interviewTarget: 30, selectionTarget: 15 },
  };

  function buildTargetFormForMember(memberId: string) {
    const member = memberRows.find((m) => m.id === memberId) || memberRows[0];
    const startDt = member?.targetDate || todayLocalIso;
    return {
      teamMemberId: member?.id || memberId,
      periodType: "MONTHLY",
      targetDate: startDt,
      targetEndDate: computeAutoPeriodEndDate(startDt, "MONTHLY"),
      sourcingTarget: member?.monthlyTarget ?? 60,
      interviewTarget: 30,
      selectionTarget: 15,
    };
  }

  const [refForm, setRefForm] = useState(referralConfig);
  const [incForm, setIncForm] = useState(incentiveConfig);
  const [targetForm, setTargetForm] = useState(() =>
    buildTargetFormForMember(memberRows[0]?.id || "")
  );

  const totals = memberRows.reduce(
    (acc, m) => ({
      joined: acc.joined + m.joined,
      selected: acc.selected + m.selected,
      cvsSourced: acc.cvsSourced + m.cvsSourced,
      interviews: acc.interviews + m.interviews,
      target: acc.target + m.target,
    }),
    { joined: 0, selected: 0, cvsSourced: 0, interviews: 0, target: 0 }
  );

  function applyCustomDates(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    params.set("week_start", rangeStart);
    params.set("week_end", rangeEnd);
    params.set("year", String(year));
    if (selectedMemberId) params.set("member_id", selectedMemberId);
    router.push(`/manager?${params.toString()}`);
  }

  function buildPresetUrl(presetId: string, yr = year) {
    const params = new URLSearchParams();
    params.set("preset", presetId);
    params.set("year", String(yr));
    if (selectedMemberId) params.set("member_id", selectedMemberId);
    return `/manager?${params.toString()}`;
  }

  async function handleAssignTarget(e: React.FormEvent) {
    e.preventDefault();
    setSavingTarget(true);
    try {
      const res = await fetch("/api/targets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(targetForm),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not assign target.");
      } else {
        toast.success("Recruitment target updated.");
        setTargetModalOpen(false);
        router.refresh();
      }
    } catch {
      toast.error("Network error while saving target.");
    } finally {
      setSavingTarget(false);
    }
  }

  async function handleSaveIncentiveConfig(e: React.FormEvent) {
    e.preventDefault();
    setSavingInc(true);
    try {
      const res = await fetch("/api/incentives/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(incForm),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not save incentive policy.");
      } else {
        toast.success("Recruiter incentive preset and amount saved.");
        setIncModalOpen(false);
        router.refresh();
      }
    } catch {
      toast.error("Network error saving incentive policy.");
    } finally {
      setSavingInc(false);
    }
  }

  async function handleSaveReferralConfig(e: React.FormEvent) {
    e.preventDefault();
    setSavingRefConfig(true);
    try {
      const res = await fetch("/api/referrals/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(refForm),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not save referral policy.");
      } else {
        toast.success("Internal Referral payment policy updated.");
        setRefModalOpen(false);
        router.refresh();
      }
    } catch {
      toast.error("Network error saving referral policy.");
    } finally {
      setSavingRefConfig(false);
    }
  }

  const currentYear = new Date().getFullYear();
  const yearOptions = [currentYear - 2, currentYear - 1, currentYear, currentYear + 1];

  return (
    <div className="space-y-4">
      {/* Overview Header Banner + Consolidated Single Filter Dropdown */}
      <Card className="overflow-visible">
        <div className="bg-[#102840] rounded-2xl px-5 py-4 text-white flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <HeaderProfileAvatar name={managerName} />
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#FFCB05]">
                STANCO SOLUTIONS &middot; MANAGER COMMAND
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold mt-0.5">Overview</h2>
              <p className="text-xs text-slate-300 mt-0.5">
                {managerName} &middot; {department}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Single Consolidated Filter Icon Dropdown inside Overview */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setDraftPreset(activePreset || "today");
                  setFilterOpen((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white/10 text-white border border-white/20 hover:bg-white/20 hover:border-[#FFCB05] text-xs font-semibold cursor-pointer transition"
              >
                <Filter className="w-3.5 h-3.5 text-[#FFCB05]" />
                <span>Filter</span>
              </button>

              {filterOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-border bg-card text-foreground shadow-2xl p-4 z-50 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-border">
                    <span className="text-xs font-extrabold uppercase tracking-wider">
                      Filter Overview Period
                    </span>
                    <button
                      type="button"
                      onClick={() => setFilterOpen(false)}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <FormField label="Year">
                        <Select
                          value={String(year)}
                          onChange={(e) => setYear(Number(e.target.value))}
                          className="h-9 text-xs"
                        >
                          {yearOptions.map((y) => (
                            <option key={y} value={y}>
                              {y}
                            </option>
                          ))}
                        </Select>
                      </FormField>
                      <FormField label="Timeline Preset">
                        <Select
                          value={draftPreset}
                          onChange={(e) => setDraftPreset(e.target.value)}
                          className="h-9 text-xs"
                        >
                          <option value="today">Today</option>
                          <option value="yesterday">Yesterday</option>
                          <option value="this_week">This Week</option>
                          <option value="last_week">Last Week</option>
                          <option value="this_month">This Month</option>
                          <option value="last_month">Last Month</option>
                          <option value="q1">Q1 (Jan – Mar)</option>
                          <option value="q2">Q2 (Apr – Jun)</option>
                          <option value="q3">Q3 (Jul – Sep)</option>
                          <option value="q4">Q4 (Oct – Dec)</option>
                          <option value="this_year">This Year</option>
                          <option value="last_year">Last Year</option>
                          <option value="custom">Custom Range</option>
                        </Select>
                      </FormField>
                    </div>

                    {draftPreset === "custom" && (
                      <div className="grid grid-cols-2 gap-2">
                        <FormField label="Start Date">
                          <Input
                            type="date"
                            value={rangeStart}
                            onChange={(e) => setRangeStart(e.target.value)}
                            className="h-9 text-xs"
                          />
                        </FormField>
                        <FormField label="End Date">
                          <Input
                            type="date"
                            value={rangeEnd}
                            onChange={(e) => setRangeEnd(e.target.value)}
                            className="h-9 text-xs"
                          />
                        </FormField>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-border">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setFilterOpen(false);
                        router.push("/manager");
                      }}
                    >
                      Clear Filter
                    </Button>
                    <Button
                      type="button"
                      variant="gold"
                      size="sm"
                      onClick={() => {
                        setFilterOpen(false);
                        if (draftPreset === "custom") {
                          const params = new URLSearchParams();
                          params.set("week_start", rangeStart);
                          params.set("week_end", rangeEnd);
                          params.set("year", String(year));
                          if (selectedMemberId) params.set("member_id", selectedMemberId);
                          router.push(`/manager?${params.toString()}`);
                        } else {
                          router.push(buildPresetUrl(draftPreset, year));
                        }
                      }}
                    >
                      Apply
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {selectedMemberId && (
              <Link
                href={`/manager?week_start=${startDate}&week_end=${endDate}&year=${year}`}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-rose-500/20 text-rose-200 text-xs font-semibold hover:bg-rose-500/30"
              >
                Clear Recruiter
                <X className="w-3.5 h-3.5" />
              </Link>
            )}

            <Button
              type="button"
              variant="gold"
              size="sm"
              onClick={() => setIncModalOpen(true)}
            >
              <Award className="w-4 h-4" />
              Incentive Policy
            </Button>
            <Button
              type="button"
              variant="gold"
              size="sm"
              onClick={() => setRefModalOpen(true)}
            >
              <Settings2 className="w-4 h-4" />
              Referral Policy
            </Button>
            <Link href="/reports">
              <Button variant="gold" size="sm">
                <ClipboardCheck className="w-4 h-4" />
                Daily Reports
              </Button>
            </Link>
            <Button
              variant="gold"
              size="sm"
              onClick={() => {
                setTargetForm(buildTargetFormForMember(targetForm.teamMemberId || memberRows[0]?.id || ""));
                setTargetModalOpen(true);
              }}
            >
              <Target className="w-4 h-4" />
              Assign Target
            </Button>
          </div>
        </div>
      </Card>

      {/* Executive-Style Compact KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiCard
          label="Open Requisitions"
          value={recruitingOverview.totalOpenings}
          subtext={`${recruitingOverview.activeJobs} active mandates`}
          icon={<Briefcase className="w-5 h-5" />}
          tone="navy"
          onClick={() =>
            setDrilldown({
              title: "Open Requisitions",
              value: recruitingOverview.totalOpenings,
              subtitle: `${recruitingOverview.activeJobs} active job mandates`,
              formula: "Sum of openings across all OPEN job requirements in the organization.",
              actionLabel: "Open Client Hub",
              onAction: () => router.push("/clients"),
            })
          }
        />
        <KpiCard
          label="Submitted"
          value={recruitingOverview.submitted ?? 0}
          subtext="Awaiting interview"
          icon={<Send className="w-5 h-5" />}
          tone="sky"
          onClick={() =>
            setDrilldown({
              title: "Submitted Profiles",
              value: recruitingOverview.submitted ?? 0,
              subtitle: `Active Period: ${activePreset}`,
              formula: "Candidates submitted to clients (SUBMITTED / TO_BE_INTERVIEWED and downstream stages) in the active timeline.",
              columns: [
                { key: "name", label: "Recruiter" },
                { key: "submitted", label: "Submitted", align: "right" },
              ],
              rows: memberRows.map((m) => ({ name: m.name, submitted: m.submitted ?? 0 })),
              actionLabel: "View Submitted Candidates",
              onAction: () =>
                router.push(`/candidates?stage=TO_BE_INTERVIEWED&start_date=${startDate}&end_date=${endDate}&preset=${activePreset}`),
            })
          }
        />
        <KpiCard
          label="Joined"
          value={recruitingOverview.joined}
          subtext="Deployed"
          icon={<UserCheck className="w-5 h-5" />}
          tone="emerald"
          onClick={() =>
            setDrilldown({
              title: "Joined Candidates",
              value: recruitingOverview.joined,
              subtitle: `Active Period: ${activePreset}`,
              formula: "Confirmed joiners (JOINED / BILLED) excluding post-joining absconded profiles.",
              columns: [
                { key: "name", label: "Recruiter" },
                { key: "joined", label: "Joined", align: "right" },
                { key: "target", label: "Target", align: "right" },
              ],
              rows: memberRows.map((m) => ({ name: m.name, joined: m.joined, target: m.target })),
              actionLabel: "View Joined Candidates",
              onAction: () =>
                router.push(`/candidates?stage=JOINED&start_date=${startDate}&end_date=${endDate}&preset=${activePreset}`),
            })
          }
        />
        <KpiCard
          label="Billed"
          value={recruitingOverview.billed}
          subtext="Invoiced"
          icon={<Handshake className="w-5 h-5" />}
          tone="amber"
          onClick={() =>
            setDrilldown({
              title: "Billed Placements",
              value: recruitingOverview.billed,
              subtitle: `Active Period: ${activePreset}`,
              formula: "Joined candidates invoiced to clients (status BILLED or billedAt populated).",
              columns: [
                { key: "name", label: "Recruiter" },
                { key: "billed", label: "Billed", align: "right" },
              ],
              rows: memberRows.map((m) => ({ name: m.name, billed: m.billed ?? 0 })),
              actionLabel: "View Billed Candidates",
              onAction: () =>
                router.push(`/candidates?stage=BILLED&start_date=${startDate}&end_date=${endDate}&preset=${activePreset}`),
            })
          }
        />
        <KpiCard
          label="Pending Billing"
          value={recruitingOverview.pendingBilling ?? 0}
          subtext="Joined − Billed"
          icon={<Receipt className="w-5 h-5" />}
          tone="gold"
          onClick={() =>
            setDrilldown({
              title: "Pending Billing",
              value: recruitingOverview.pendingBilling ?? 0,
              subtitle: "Joined candidates awaiting client billing",
              formula: `Joined (${recruitingOverview.joined}) − Billed (${recruitingOverview.billed}).`,
              actionLabel: "View Joined Candidates",
              onAction: () =>
                router.push(`/candidates?stage=JOINED&start_date=${startDate}&end_date=${endDate}&preset=${activePreset}`),
            })
          }
        />
        <KpiCard
          label="Absconded"
          value={recruitingOverview.absconded ?? 0}
          subtext="Need backfill"
          icon={<AlertTriangle className="w-5 h-5" />}
          tone="amber"
          onClick={() =>
            setDrilldown({
              title: "Absconded Candidates",
              value: recruitingOverview.absconded ?? 0,
              subtitle: `Active Period: ${activePreset}`,
              formula: "Candidates marked ABSCONDED in the active period requiring backfill.",
              actionLabel: "Open Talent Directory",
              onAction: () =>
                router.push(`/candidates?start_date=${startDate}&end_date=${endDate}&preset=${activePreset}`),
            })
          }
        />
      </div>

      {/* Compact Operational Status Pills — Equal Spacing in One Line */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <Link
          href="/manager/performance#leaderboard"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-card border border-border font-semibold hover:border-[#FFCB05] hover:bg-[#FFCB05]/10 hover:shadow-[0_0_12px_rgba(255,203,5,0.28)] transition-all whitespace-nowrap"
        >
          <Users className="w-3.5 h-3.5 text-[#102840] dark:text-[#FFCB05] shrink-0" />
          {summary.activeRecruiters}/{summary.totalRecruiters} Active Recruiters
        </Link>
        <Link
          href="/reports"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-card border border-border font-semibold text-[#102840] dark:text-[#FFCB05] hover:border-[#FFCB05] hover:bg-[#FFCB05]/10 hover:shadow-[0_0_12px_rgba(255,203,5,0.28)] transition-all whitespace-nowrap"
        >
          <ClipboardCheck className="w-3.5 h-3.5 text-[#102840] dark:text-[#FFCB05] shrink-0" />
          Daily Reports
        </Link>
      </div>

      {/* Unified Target Summary Card (Joined-Based Achievement) */}
      <TargetSummaryCard
        title="Team Target"
        assignedTarget={totals.target}
        achieved={recruitingOverview.achieved ?? recruitingOverview.joined}
        stages={{
          sourced: sourcingChannelsOverview.totalSourced,
          submitted: recruitingOverview.submitted ?? recruitingOverview.toBeInterviewed,
          interviewed: recruitingOverview.interviewsAttended,
          selected: recruitingOverview.selected,
          offered: recruitingOverview.offered ?? recruitingOverview.selected,
          joined: recruitingOverview.joined,
          billed: recruitingOverview.billed,
        }}
        onStageClick={(stageKey) =>
          router.push(
            `/candidates?stage=${stageKey}&start_date=${startDate}&end_date=${endDate}&preset=${activePreset}`
          )
        }
      />

      {/* Full-Width Recruiter Performance Table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-3 border-b border-border flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-foreground">Recruiter Performance</h3>
            <p className="text-xs text-muted-foreground">
              Click any recruiter to filter lifecycle and sourcing metrics
            </p>
          </div>
          <span className="text-xs font-semibold text-muted-foreground tabular-nums">
            {memberRows.length} Recruiters
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#102840] text-white text-[11px] uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3 text-left font-bold text-[#FFCB05]">Recruiter</th>
                <th className="px-3 py-3 text-right font-bold">Sourced</th>
                <th className="px-3 py-3 text-right font-bold">Submitted</th>
                <th className="px-3 py-3 text-right font-bold">Interviewed</th>
                <th className="px-3 py-3 text-right font-bold">Selected</th>
                <th className="px-3 py-3 text-right font-bold">Offered</th>
                <th className="px-3 py-3 text-right font-bold">Joined</th>
                <th className="px-3 py-3 text-right font-bold">Billed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {memberRows.map((m) => (
                <tr
                  key={m.id}
                  className={cn(
                    "hover:bg-[#FFCB05]/10 transition",
                    m.isSelectedFilter && "bg-[#FFCB05]/15"
                  )}
                >
                  <td className="px-5 py-2.5 font-semibold text-foreground">
                    <Link
                      href={`/manager?week_start=${startDate}&week_end=${endDate}&year=${year}&member_id=${m.id}`}
                      className="flex items-center gap-2.5 hover:text-[#102840] dark:hover:text-[#FFCB05]"
                    >
                      <span className="w-7 h-7 rounded-full bg-[#102840] text-[#FFCB05] text-xs font-bold flex items-center justify-center shrink-0">
                        {m.name.slice(0, 1).toUpperCase()}
                      </span>
                      <span>{m.name}</span>
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums font-semibold">
                    {m.cvsSourced}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-sky-700 dark:text-sky-400">
                    {m.submitted ?? 0}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums font-semibold">
                    {m.interviews}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums font-bold text-indigo-600 dark:text-indigo-400">
                    {m.selected}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-violet-600 dark:text-violet-400">
                    {m.offered ?? 0}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                    {m.joined}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums font-bold text-amber-600 dark:text-[#FFCB05]">
                    {m.billed ?? 0}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-muted/60 border-t border-border font-bold">
              <tr>
                <td className="px-5 py-2.5">Total</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{totals.cvsSourced}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">
                  {memberRows.reduce((s, m) => s + (m.submitted ?? 0), 0)}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums">{totals.interviews}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{totals.selected}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">
                  {memberRows.reduce((s, m) => s + (m.offered ?? 0), 0)}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums">{totals.joined}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">
                  {memberRows.reduce((s, m) => s + (m.billed ?? 0), 0)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      {/* Recruitment Operations & Sourcing Channels (Bottom) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="overflow-hidden">
          <div className="px-5 py-3 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[#102840] dark:text-[#FFCB05]" />
              <div>
                <h3 className="text-sm font-bold text-foreground">Recruitment Operations</h3>
                <p className="text-xs text-muted-foreground">
                  Active mandates, interviews, selections, deployments &amp; billing
                </p>
              </div>
            </div>
            <Link
              href="/jobs"
              className="text-xs font-bold text-[#102840] dark:text-[#FFCB05] hover:underline"
            >
              View Requisitions →
            </Link>
          </div>
          <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl bg-muted/40 border border-border p-3">
              <div className="text-[10.5px] font-semibold text-muted-foreground uppercase">
                Active Mandates
              </div>
              <div className="text-xl font-extrabold text-foreground tabular-nums mt-0.5">
                {recruitingOverview.activeJobs}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {recruitingOverview.totalOpenings} openings
              </div>
            </div>
            <div className="rounded-xl bg-muted/40 border border-border p-3">
              <div className="text-[10.5px] font-semibold text-muted-foreground uppercase">
                Interviewed
              </div>
              <div className="text-xl font-extrabold text-indigo-600 dark:text-indigo-400 tabular-nums mt-0.5">
                {recruitingOverview.interviewsAttended}
              </div>
              <div className="text-[11px] text-muted-foreground">Interviews attended</div>
            </div>
            <div className="rounded-xl bg-muted/40 border border-border p-3">
              <div className="text-[10.5px] font-semibold text-muted-foreground uppercase">
                Selected
              </div>
              <div className="text-xl font-extrabold text-violet-600 dark:text-violet-400 tabular-nums mt-0.5">
                {recruitingOverview.selected}
              </div>
              <div className="text-[11px] text-muted-foreground">Candidates selected</div>
            </div>
            <div className="rounded-xl bg-muted/40 border border-border p-3">
              <div className="text-[10.5px] font-semibold text-muted-foreground uppercase">
                Joined / Billed
              </div>
              <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                {recruitingOverview.joined} / {recruitingOverview.billed}
              </div>
              <div className="text-[11px] text-muted-foreground">Deployed / Invoiced</div>
            </div>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="px-5 py-3 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-[#102840] dark:text-[#FFCB05]" />
              <div>
                <h3 className="text-sm font-bold text-foreground">Sourcing Channels</h3>
                <p className="text-xs text-muted-foreground">
                  Distribution across Field Sourcing, Employee Referral &amp; Social Media
                </p>
              </div>
            </div>
            <Link
              href="/candidates"
              className="text-xs font-bold text-[#102840] dark:text-[#FFCB05] hover:underline"
            >
              View Talent Pool →
            </Link>
          </div>
          <div className="p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-muted-foreground">Sourcing Channels</span>
              <span className="font-extrabold text-foreground tabular-nums">
                {sourcingChannelsOverview.totalSourced} candidates ({sourcingChannelsOverview.withAttachments} CVs)
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {sourcingChannelsOverview.channels.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl bg-muted/40 border border-border px-3 py-2 flex items-center justify-between gap-2"
                >
                  <span className="text-xs font-semibold text-muted-foreground leading-snug">
                    {item.label}
                  </span>
                  <span className="text-sm font-extrabold text-foreground tabular-nums">
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Configure Internal Referral Payment Policy Modal */}
      <Modal
        open={refModalOpen}
        onClose={() => setRefModalOpen(false)}
        title="Referral Policy"
        subtitle="Configure DOJ eligibility, payout, and reminder days"
      >
        <form onSubmit={handleSaveReferralConfig} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <FormField
              label="Eligibility Days"
              required
            >
              <Input
                type="number"
                min={1}
                max={365}
                value={refForm.eligibilityDaysAfterDoj}
                onChange={(e) =>
                  setRefForm({ ...refForm, eligibilityDaysAfterDoj: Number(e.target.value) })
                }
                required
              />
            </FormField>
            <FormField label="Reminder Days">
              <Input
                type="number"
                min={0}
                max={60}
                value={refForm.reminderLeadDays}
                onChange={(e) =>
                  setRefForm({ ...refForm, reminderLeadDays: Number(e.target.value) })
                }
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Payout Amount">
              <Input
                type="number"
                min={0}
                step="100"
                value={refForm.paymentAmount}
                onChange={(e) =>
                  setRefForm({ ...refForm, paymentAmount: Number(e.target.value) })
                }
              />
            </FormField>
            <FormField label="Currency">
              <Input
                value={refForm.currency}
                onChange={(e) => setRefForm({ ...refForm, currency: e.target.value })}
                placeholder="INR"
              />
            </FormField>
          </div>
          <FormField label="Notes">
            <Input
              value={refForm.notes}
              onChange={(e) => setRefForm({ ...refForm, notes: e.target.value })}
              placeholder="Optional terms & payout schedule notes"
            />
          </FormField>
          <div className="pt-3 border-t border-border flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setRefModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="gold" loading={savingRefConfig}>
              Save Policy
            </Button>
          </div>
        </form>
      </Modal>

      {/* Assign Recruitment Target Modal */}
      <Modal
        open={targetModalOpen}
        onClose={() => setTargetModalOpen(false)}
        title="Assign Recruitment Target"
        subtitle="Set monthly joining target for a recruiter"
      >
        <form onSubmit={handleAssignTarget} className="space-y-4">
          <FormField label="Recruiter" required>
            <Select
              value={targetForm.teamMemberId}
              onChange={(e) => setTargetForm(buildTargetFormForMember(e.target.value))}
              required
            >
              {memberRows.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.employeeCode})
                </option>
              ))}
            </Select>
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Period" required>
              <Select
                value={targetForm.periodType}
                onChange={(e) => {
                  const nextPeriod = e.target.value;
                  const preset = PERIOD_TARGET_PRESETS[nextPeriod] || PERIOD_TARGET_PRESETS.MONTHLY;
                  setTargetForm((prev) => ({
                    ...prev,
                    periodType: nextPeriod,
                    targetEndDate: computeAutoPeriodEndDate(prev.targetDate, nextPeriod),
                    ...preset,
                  }));
                }}
              >
                <option value="MONTHLY">Monthly</option>
              </Select>
            </FormField>
            <FormField label="Target Start Date" required>
              <Input
                type="date"
                value={targetForm.targetDate}
                onChange={(e) => {
                  const nextStart = e.target.value;
                  setTargetForm((prev) => ({
                    ...prev,
                    targetDate: nextStart,
                    targetEndDate: computeAutoPeriodEndDate(nextStart, prev.periodType),
                  }));
                }}
                required
              />
            </FormField>
            <FormField label="Target End Date" required>
              <Input
                type="date"
                value={targetForm.targetEndDate}
                min={targetForm.targetDate}
                onChange={(e) =>
                  setTargetForm((prev) => ({ ...prev, targetEndDate: e.target.value }))
                }
                required
              />
            </FormField>
          </div>
          <p className="text-[11px] text-muted-foreground -mt-2">
            Auto-calculated from <strong>{targetForm.targetDate}</strong> to{" "}
            <strong>{targetForm.targetEndDate}</strong> ({targetForm.periodType.toLowerCase()}). Both dates and target numbers remain editable.
          </p>

          <div>
            <FormField label="Joining Target" required>
              <Input
                type="number"
                min={0}
                value={targetForm.sourcingTarget}
                onChange={(e) =>
                  setTargetForm({ ...targetForm, sourcingTarget: Number(e.target.value) })
                }
                required
              />
            </FormField>
          </div>

          <div className="pt-3 border-t border-border flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setTargetModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="gold" loading={savingTarget}>
              Save Target
            </Button>
          </div>
        </form>
      </Modal>

      {/* Recruiter Client-Requirement Fulfillment Incentive Preset & Amount Modal */}
      <Modal
        open={incModalOpen}
        onClose={() => setIncModalOpen(false)}
        title="Incentive Policy"
        subtitle="Unlocked when joined candidates fulfill the client requirement"
      >
        <form onSubmit={handleSaveIncentiveConfig} className="space-y-4">
          <FormField label="Quick Preset">
            <Select
              value={
                [
                  "Client Requirement Fulfilled Bonus",
                  "Full Closure Milestone Bonus",
                  "High-Volume Joining Incentive",
                ].includes(incForm.presetName)
                  ? incForm.presetName
                  : "CUSTOM"
              }
              onChange={(e) => {
                const v = e.target.value;
                if (v === "Client Requirement Fulfilled Bonus") {
                  setIncForm({
                    ...incForm,
                    presetName: v,
                    incentiveAmount: 1500,
                    perExtraCandidate: 150,
                  });
                } else if (v === "Full Closure Milestone Bonus") {
                  setIncForm({
                    ...incForm,
                    presetName: v,
                    incentiveAmount: 2500,
                    perExtraCandidate: 200,
                  });
                } else if (v === "High-Volume Joining Incentive") {
                  setIncForm({
                    ...incForm,
                    presetName: v,
                    incentiveAmount: 3000,
                    perExtraCandidate: 100,
                  });
                }
              }}
            >
              <option value="Client Requirement Fulfilled Bonus">
                Client Requirement Fulfilled Bonus (₹1,500 + ₹150/extra joining)
              </option>
              <option value="Full Closure Milestone Bonus">
                Full Closure Milestone Bonus (₹2,500 + ₹200/extra joining)
              </option>
              <option value="High-Volume Joining Incentive">
                High-Volume Joining Incentive (₹3,000 + ₹100/extra joining)
              </option>
              <option value="CUSTOM">Custom Preset</option>
            </Select>
          </FormField>

          <FormField label="Preset Title" required>
            <Input
              value={incForm.presetName}
              onChange={(e) => setIncForm({ ...incForm, presetName: e.target.value })}
              placeholder="e.g. Client Requirement Fulfilled Bonus"
              required
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Base Bonus (₹)" required>
              <Input
                type="number"
                min={0}
                step="50"
                value={incForm.incentiveAmount}
                onChange={(e) =>
                  setIncForm({ ...incForm, incentiveAmount: Number(e.target.value) })
                }
                required
              />
            </FormField>
            <FormField
              label="Extra Joining (₹)"
              hint="Bonus per extra joining"
            >
              <Input
                type="number"
                min={0}
                step="10"
                value={incForm.perExtraCandidate}
                onChange={(e) =>
                  setIncForm({ ...incForm, perExtraCandidate: Number(e.target.value) })
                }
              />
            </FormField>
          </div>

          <FormField label="Policy Notes">
            <Input
              value={incForm.description}
              onChange={(e) => setIncForm({ ...incForm, description: e.target.value })}
              placeholder="e.g. Credited with monthly payroll when cumulative joined candidates fulfill overall client requirement."
            />
          </FormField>

          <label className="flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={incForm.isActive}
              onChange={(e) => setIncForm({ ...incForm, isActive: e.target.checked })}
              className="rounded border-border"
            />
            Enable incentive badge &amp; payout display when recruiters exceed target
          </label>

          <div className="pt-3 border-t border-border flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setIncModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="gold" loading={savingInc}>
              Save Policy
            </Button>
          </div>
        </form>
      </Modal>
      <StatDrilldownModal data={drilldown} onClose={() => setDrilldown(null)} />
    </div>
  );
}
