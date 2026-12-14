import { prisma } from "./prisma";
import { candidateMatchesLifecycleStage, normalizeLifecycleStage } from "./lifecycle";

export type TimelinePreset =
  | "today"
  | "yesterday"
  | "this_week"
  | "last_week"
  | "this_month"
  | "last_month"
  | "q1"
  | "q2"
  | "q3"
  | "q4"
  | "this_quarter"
  | "this_year"
  | "last_year"
  | "custom";

export interface DateRange {
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
  label: string;
}

function fmtDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function resolveTimelineRange(
  preset: string | null | undefined,
  customFrom?: string | null,
  customTo?: string | null,
  referenceDate: Date = new Date()
): DateRange {
  const now = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  const p = (preset || "this_week").toLowerCase() as TimelinePreset;

  if (p === "custom" && customFrom && customTo) {
    const from = customFrom <= customTo ? customFrom : customTo;
    const to = customFrom <= customTo ? customTo : customFrom;
    return { from, to, label: `${from} to ${to}` };
  }

  if (p === "today") {
    const d = fmtDate(now);
    return { from: d, to: d, label: "Today" };
  }

  if (p === "yesterday") {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    const d = fmtDate(y);
    return { from: d, to: d, label: "Yesterday" };
  }

  if (p === "this_week") {
    const start = new Date(now);
    start.setDate(now.getDate() - now.getDay());
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return { from: fmtDate(start), to: fmtDate(end), label: "This Week" };
  }

  if (p === "last_week") {
    const start = new Date(now);
    start.setDate(now.getDate() - now.getDay() - 7);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return { from: fmtDate(start), to: fmtDate(end), label: "Last Week" };
  }

  if (p === "q1") {
    return { from: `${now.getFullYear()}-01-01`, to: `${now.getFullYear()}-03-31`, label: "Q1 (Jan – Mar)" };
  }
  if (p === "q2") {
    return { from: `${now.getFullYear()}-04-01`, to: `${now.getFullYear()}-06-30`, label: "Q2 (Apr – Jun)" };
  }
  if (p === "q3") {
    return { from: `${now.getFullYear()}-07-01`, to: `${now.getFullYear()}-09-30`, label: "Q3 (Jul – Sep)" };
  }
  if (p === "q4") {
    return { from: `${now.getFullYear()}-10-01`, to: `${now.getFullYear()}-12-31`, label: "Q4 (Oct – Dec)" };
  }

  if (p === "this_month") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { from: fmtDate(start), to: fmtDate(end), label: "This Month" };
  }

  if (p === "last_month") {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { from: fmtDate(start), to: fmtDate(end), label: "Last Month" };
  }

  if (p === "this_quarter") {
    const qStartMonth = Math.floor(now.getMonth() / 3) * 3;
    const start = new Date(now.getFullYear(), qStartMonth, 1);
    const end = new Date(now.getFullYear(), qStartMonth + 3, 0);
    return { from: fmtDate(start), to: fmtDate(end), label: "This Quarter" };
  }

  if (p === "this_year") {
    const start = new Date(now.getFullYear(), 0, 1);
    const end = new Date(now.getFullYear(), 11, 31);
    return { from: fmtDate(start), to: fmtDate(end), label: "This Year" };
  }

  if (p === "last_year") {
    const y = now.getFullYear() - 1;
    return { from: `${y}-01-01`, to: `${y}-12-31`, label: "Last Year" };
  }

  // Fallback to this_week
  const start = new Date(now);
  start.setDate(now.getDate() - now.getDay());
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return { from: fmtDate(start), to: fmtDate(end), label: "This Week (Sun–Sat)" };
}

export function scaleMonthlyTarget(
  monthlyBase: number,
  startDate: string,
  endDate: string,
  preset?: string | null
): number {
  if (monthlyBase <= 0) return 0;
  const dailyBase = Math.max(1, Math.round(monthlyBase / 26));
  const weeklyBase = Math.max(1, Math.round(monthlyBase / 4));
  const p = (preset || "").toLowerCase();

  if (p === "today" || p === "yesterday") return dailyBase;
  if (p === "this_week" || p === "last_week") return weeklyBase;
  if (p === "this_month" || p === "last_month") return monthlyBase;
  if (["q1", "q2", "q3", "q4"].includes(p)) return monthlyBase * 3;
  if (p === "this_year" || p === "last_year" || p === "all_time") return monthlyBase * 12;

  const startDt = new Date(`${startDate}T00:00:00`);
  const endDt = new Date(`${endDate}T00:00:00`);
  const rangeDays =
    Number.isNaN(startDt.getTime()) || Number.isNaN(endDt.getTime())
      ? 1
      : Math.max(1, Math.round((endDt.getTime() - startDt.getTime()) / 86400000) + 1);

  if (rangeDays <= 1) return dailyBase;
  if (rangeDays <= 7) return weeklyBase;
  if (rangeDays <= 31) return monthlyBase;
  if (rangeDays <= 95) return monthlyBase * 3;
  if (rangeDays >= 360) return monthlyBase * 12;
  return Math.max(1, Math.round((monthlyBase / 30) * rangeDays));
}

export interface DailyPerformanceRow {
  date: string;
  sourced: number;
  submitted: number;
  toBeInterviewed: number;
  interviewed: number;
  toBeJoined: number;
  offered: number;
  joined: number;
  billed: number;
  target: number;
  achieved: number;
  achievementPct: number | null;
}

export interface TimelinePerformanceRow {
  key: string;
  timeline: string;
  target: number;
  achieved: number;
  strikeRatePct: number | null;
}

export interface RecruiterPerformanceSummary {
  recruiterId: string;
  userId: string;
  fullName: string;
  email: string;
  employeeCode: string;
  designation: string;
  teamName: string;
  sourced: number;
  submitted: number;
  toBeInterviewed: number;
  interviewed: number;
  toBeJoined: number;
  offered: number;
  joined: number;
  billed: number;
  assignedTarget: number;
  achieved: number;
  remaining: number;
  targetAchievementPct: number | null;
  recruitmentConversionPct: number | null;
  timelineBreakdown: TimelinePerformanceRow[];
  dailyRows: DailyPerformanceRow[];
  clientBreakdown: Array<{
    clientId: string;
    clientName: string;
    sourced: number;
    interviewed: number;
    toBeJoined: number;
    joined: number;
    billed: number;
    conversionPct: number | null;
  }>;
  targetHistory: Array<{
    id: string;
    periodType: string;
    targetDate: string;
    sourcingTarget: number;
    interviewTarget: number;
    selectionTarget: number;
  }>;
}

function isoDateOnly(d?: Date | string | null): string | null {
  if (!d) return null;
  if (d instanceof Date) return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  const s = String(d).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

function enumerateDates(from: string, to: string, maxDays = 90): string[] {
  const result: string[] = [];
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return result;
  const cur = new Date(start);
  while (cur <= end && result.length < maxDays) {
    result.push(fmtDate(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return result;
}

export async function buildRecruiterPerformanceData(params: {
  organizationId: string;
  recruiterIds?: string[];
  managerId?: string | null;
  clientId?: string | null;
  jobRequirementId?: string | null;
  range: DateRange;
}): Promise<RecruiterPerformanceSummary[]> {
  const { organizationId, recruiterIds, managerId, clientId, jobRequirementId, range } = params;

  const teamMembers = await prisma.teamMember.findMany({
    where: {
      organizationId,
      isActive: true,
      ...(recruiterIds && recruiterIds.length > 0 ? { id: { in: recruiterIds } } : {}),
      ...(managerId ? { managerId } : {}),
    },
    include: {
      user: { select: { id: true, fullName: true, email: true } },
      team: { select: { name: true } },
    },
    orderBy: { user: { fullName: "asc" } },
  });

  if (teamMembers.length === 0) return [];
  const memberIds = teamMembers.map((m) => m.id);

  // Fetch all candidates for these recruiters (with optional client/job filter)
  // We fetch broadly so status transitions (e.g., sourced earlier, joined inside range) are attributed accurately to their transition dates.
  const [candidates, targets] = await Promise.all([
    prisma.candidate.findMany({
      where: {
        organizationId,
        recruiterId: { in: memberIds },
        ...(clientId ? { clientId } : {}),
        ...(jobRequirementId ? { jobRequirementId } : {}),
      },
      include: {
        client: { select: { id: true, name: true } },
        interviews: { select: { status: true, result: true, interviewAt: true } },
        statusHistory: {
          select: { toStatus: true, createdAt: true },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
    prisma.recruitmentTarget.findMany({
      where: {
        organizationId,
        teamMemberId: { in: memberIds },
      },
      orderBy: [{ updatedAt: "desc" }, { targetDate: "desc" }],
    }),
  ]);

  const inRange = (d: string | null): d is string => Boolean(d && d >= range.from && d <= range.to);

  // Compute day count for target scaling when range is multi-day or single-day
  const startDt = new Date(`${range.from}T00:00:00`);
  const endDt = new Date(`${range.to}T00:00:00`);
  const rangeDays = Math.max(1, Math.round((endDt.getTime() - startDt.getTime()) / 86400000) + 1);
  const dateList = enumerateDates(range.from, range.to, 62);

  return teamMembers.map((member) => {
    const mine = candidates.filter((c) => c.recruiterId === member.id);
    const myTargets = targets.filter((t) => t.teamMemberId === member.id);

    // Monthly-only target model: derive all timeline targets proportionally from the assigned Monthly target
    const latestMonthly = myTargets.find((t) => t.periodType === "MONTHLY") ?? myTargets[0] ?? null;
    const monthlyBase = latestMonthly ? latestMonthly.sourcingTarget : 0;
    const weeklyBase = monthlyBase > 0 ? Math.max(1, Math.round(monthlyBase / 4)) : 0;
    const dailyBase = monthlyBase > 0 ? Math.max(1, Math.round(monthlyBase / 26)) : 0;

    // Assigned target scaled dynamically to the selected timeline filter
    let assignedTarget = 0;
    if (monthlyBase > 0) {
      if (rangeDays <= 1) {
        assignedTarget = dailyBase;
      } else if (rangeDays <= 7) {
        assignedTarget = weeklyBase;
      } else if (rangeDays <= 31) {
        assignedTarget = monthlyBase;
      } else if (rangeDays <= 95) {
        assignedTarget = monthlyBase * 3;
      } else if (rangeDays >= 360) {
        assignedTarget = monthlyBase * 12;
      } else {
        assignedTarget = Math.max(1, Math.round((monthlyBase / 30) * rangeDays));
      }
    }

    const dailyMap = new Map<string, DailyPerformanceRow>();
    for (const d of dateList) {
      dailyMap.set(d, {
        date: d,
        sourced: 0,
        submitted: 0,
        toBeInterviewed: 0,
        interviewed: 0,
        toBeJoined: 0,
        offered: 0,
        joined: 0,
        billed: 0,
        target: dailyBase,
        achieved: 0,
        achievementPct: null,
      });
    }

    const ensureDay = (d: string): DailyPerformanceRow => {
      let row = dailyMap.get(d);
      if (!row) {
        row = {
          date: d,
          sourced: 0,
          submitted: 0,
          toBeInterviewed: 0,
          interviewed: 0,
          toBeJoined: 0,
          offered: 0,
          joined: 0,
          billed: 0,
          target: dailyBase,
          achieved: 0,
          achievementPct: null,
        };
        dailyMap.set(d, row);
      }
      return row;
    };

    let sourced = 0;
    let submitted = 0;
    let toBeInterviewed = 0;
    let interviewed = 0;
    let toBeJoined = 0;
    let offered = 0;
    let joined = 0;
    let billed = 0;

    const clientMap = new Map<
      string,
      {
        clientId: string;
        clientName: string;
        sourced: number;
        interviewed: number;
        toBeJoined: number;
        joined: number;
        billed: number;
      }
    >();

    const ensureClient = (cid: string, cname: string) => {
      let entry = clientMap.get(cid);
      if (!entry) {
        entry = {
          clientId: cid,
          clientName: cname,
          sourced: 0,
          interviewed: 0,
          toBeJoined: 0,
          joined: 0,
          billed: 0,
        };
        clientMap.set(cid, entry);
      }
      return entry;
    };

    for (const c of mine) {
      const findTransitionDate = (stages: string[]): string | null => {
        const hit = c.statusHistory.find((h) => {
          const norm = normalizeLifecycleStage(h.toStatus) || h.toStatus.toUpperCase();
          return stages.includes(norm) || stages.includes(h.toStatus.toUpperCase());
        });
        return hit ? isoDateOnly(hit.createdAt) : null;
      };

      const sourcedDate = isoDateOnly(c.sourcingDate);
      const tbiDate =
        isoDateOnly(c.interviews[0]?.interviewAt) ||
        findTransitionDate(["TO_BE_INTERVIEWED", "INTERVIEW_SCHEDULED"]) ||
        sourcedDate;
      const interviewedDate =
        isoDateOnly(c.interviews.find((iv) => iv.status === "ATTENDED")?.interviewAt) ||
        findTransitionDate(["INTERVIEWED", "SECOND_ROUND_INTERVIEW"]) ||
        tbiDate;
      const toBeJoinedDate =
        isoDateOnly(c.offeredAt) ||
        findTransitionDate(["TO_BE_JOINED", "SELECTED", "OFFERED"]) ||
        interviewedDate;
      const joinedDate =
        isoDateOnly(c.joinedDate) ||
        findTransitionDate(["JOINED"]) ||
        null;
      const billedDate =
        isoDateOnly(c.billedAt) ||
        findTransitionDate(["BILLED"]) ||
        null;

      const cEntry = ensureClient(c.client.id, c.client.name);

      if (inRange(sourcedDate)) {
        sourced += 1;
        if (c.status === "SUBMITTED") submitted += 1;
        if (c.status === "OFFERED") offered += 1;
        cEntry.sourced += 1;
        const row = ensureDay(sourcedDate);
        row.sourced += 1;
      }

      if (candidateMatchesLifecycleStage(c, "TO_BE_INTERVIEWED") && inRange(tbiDate)) {
        toBeInterviewed += 1;
        ensureDay(tbiDate).toBeInterviewed += 1;
      }

      if (candidateMatchesLifecycleStage(c, "INTERVIEWED") && inRange(interviewedDate)) {
        interviewed += 1;
        cEntry.interviewed += 1;
        ensureDay(interviewedDate).interviewed += 1;
      }

      if (candidateMatchesLifecycleStage(c, "TO_BE_JOINED") && inRange(toBeJoinedDate)) {
        toBeJoined += 1;
        cEntry.toBeJoined += 1;
        ensureDay(toBeJoinedDate).toBeJoined += 1;
      }

      if (candidateMatchesLifecycleStage(c, "JOINED") && inRange(joinedDate)) {
        joined += 1;
        cEntry.joined += 1;
        const row = ensureDay(joinedDate);
        row.joined += 1;
        row.achieved += 1;
      }

      if (candidateMatchesLifecycleStage(c, "BILLED") && inRange(billedDate)) {
        billed += 1;
        cEntry.billed += 1;
        ensureDay(billedDate).billed += 1;
      }
    }

    const dailyRows = Array.from(dailyMap.values())
      .map((r) => ({
        ...r,
        achievementPct:
          r.target > 0 ? Math.round((r.achieved / r.target) * 1000) / 10 : null,
      }))
      .sort((a, b) => (a.date < b.date ? 1 : -1));

    const achieved = joined;
    const remaining = Math.max(0, assignedTarget - achieved);
    const targetAchievementPct =
      assignedTarget > 0 ? Math.round((achieved / assignedTarget) * 1000) / 10 : null;
    const recruitmentConversionPct =
      sourced > 0 ? Math.round((joined / sourced) * 1000) / 10 : null;

    // 8-timeline breakdown: Today, Week, Month, Q1, Q2, Q3, Q4, Yearly
    // Target achievement is based on Joined / Target * 100.
    const nowRef = new Date();
    const todayRange = resolveTimelineRange("today", null, null, nowRef);
    const weekRange = resolveTimelineRange("this_week", null, null, nowRef);
    const monthRange = resolveTimelineRange("this_month", null, null, nowRef);
    const q1Range = resolveTimelineRange("q1", null, null, nowRef);
    const q2Range = resolveTimelineRange("q2", null, null, nowRef);
    const q3Range = resolveTimelineRange("q3", null, null, nowRef);
    const q4Range = resolveTimelineRange("q4", null, null, nowRef);
    const yearRange = resolveTimelineRange("this_year", null, null, nowRef);

    const countJoinedIn = (r: DateRange) =>
      mine.reduce((acc, c) => {
        if (!candidateMatchesLifecycleStage(c, "JOINED")) return acc;
        const d = isoDateOnly(c.joinedDate) || isoDateOnly(c.sourcingDate);
        return d && d >= r.from && d <= r.to ? acc + 1 : acc;
      }, 0);

    const todayExplicit = myTargets.find(
      (t) => t.periodType === "DAILY" && t.targetDate === todayRange.from
    )?.sourcingTarget;
    const monthExplicit = myTargets.find(
      (t) => t.periodType === "MONTHLY" && t.targetDate.slice(0, 7) === monthRange.from.slice(0, 7)
    )?.sourcingTarget;
    const qExplicit = (qr: DateRange) =>
      myTargets.find(
        (t) => t.periodType === "QUARTERLY" && t.targetDate >= qr.from && t.targetDate <= qr.to
      )?.sourcingTarget;
    const yearExplicit = myTargets.find(
      (t) => t.periodType === "YEARLY" && t.targetDate.slice(0, 4) === yearRange.from.slice(0, 4)
    )?.sourcingTarget;

    const timelineDefs: Array<{ key: string; timeline: string; range: DateRange; target: number }> = [
      { key: "today", timeline: "Today", range: todayRange, target: todayExplicit ?? dailyBase },
      { key: "week", timeline: "Week", range: weekRange, target: weeklyBase },
      { key: "month", timeline: "Month", range: monthRange, target: monthExplicit ?? monthlyBase },
      { key: "q1", timeline: "Q1", range: q1Range, target: qExplicit(q1Range) ?? monthlyBase * 3 },
      { key: "q2", timeline: "Q2", range: q2Range, target: qExplicit(q2Range) ?? monthlyBase * 3 },
      { key: "q3", timeline: "Q3", range: q3Range, target: qExplicit(q3Range) ?? monthlyBase * 3 },
      { key: "q4", timeline: "Q4", range: q4Range, target: qExplicit(q4Range) ?? monthlyBase * 3 },
      { key: "yearly", timeline: "Yearly", range: yearRange, target: yearExplicit ?? monthlyBase * 12 },
    ];

    const timelineBreakdown: TimelinePerformanceRow[] = timelineDefs.map((td) => {
      const ach = countJoinedIn(td.range);
      return {
        key: td.key,
        timeline: td.timeline,
        target: td.target,
        achieved: ach,
        strikeRatePct: td.target > 0 ? Math.round((ach / td.target) * 1000) / 10 : null,
      };
    });

    const clientBreakdown = Array.from(clientMap.values())
      .filter((x) => x.sourced + x.interviewed + x.toBeJoined + x.joined + x.billed > 0)
      .map((x) => ({
        ...x,
        conversionPct:
          x.sourced > 0 ? Math.round((x.joined / x.sourced) * 1000) / 10 : null,
      }))
      .sort((a, b) => b.sourced - a.sourced);

    return {
      recruiterId: member.id,
      userId: member.user.id,
      fullName: member.user.fullName,
      email: member.user.email,
      employeeCode: member.employeeCode,
      designation: "Recruiter",
      teamName: member.team?.name || "General Staffing",
      sourced,
      submitted,
      toBeInterviewed,
      interviewed,
      toBeJoined,
      offered,
      joined,
      billed,
      assignedTarget,
      achieved,
      remaining,
      targetAchievementPct,
      recruitmentConversionPct,
      timelineBreakdown,
      dailyRows,
      clientBreakdown,
      targetHistory: myTargets.slice(0, 12).map((t) => ({
        id: t.id,
        periodType: t.periodType,
        targetDate: t.targetDate,
        sourcingTarget: t.sourcingTarget,
        interviewTarget: t.interviewTarget,
        selectionTarget: t.selectionTarget,
      })),
    };
  });
}
