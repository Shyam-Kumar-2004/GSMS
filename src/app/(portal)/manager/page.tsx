import React from "react";
import { prisma } from "@/lib/prisma";
import { requirePageUser, resolveEffectiveManagerId } from "@/lib/auth";
import { mapToSourcingChannel, parsePeriodRange } from "@/lib/utils";
import { candidateMatchesLifecycleStage, computeLifecycleMetrics } from "@/lib/lifecycle";
import { autoFinalizeExpiredDraftReports } from "@/lib/auto-finalize-reports";
import { scaleMonthlyTarget } from "@/lib/performance";
import { ManagerDashboardClient } from "@/components/manager-dashboard-client";

export default async function ManagerDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    week_start?: string;
    week_end?: string;
    preset?: string;
    year?: string;
    member_id?: string;
  }>;
}) {
  const user = await requirePageUser(["MANAGER", "SUPER_ADMIN"]);
  await autoFinalizeExpiredDraftReports(user.organizationId);
  const sp = await searchParams;
  const { startDate, endDate, activePreset, selectedYear } = parsePeriodRange(
    sp.week_start,
    sp.week_end,
    sp.preset,
    sp.year
  );

  const managerId = await resolveEffectiveManagerId(user);
  if (!managerId) {
    return (
      <div className="rounded-2xl bg-card border border-border p-10 text-center">
        <h2 className="text-lg font-bold">Manager Profile Pending</h2>
        <p className="text-sm text-muted-foreground mt-1">
          No manager profile is linked to this account yet. Contact your Super Admin.
        </p>
      </div>
    );
  }

  const manager = await prisma.manager.findUnique({
    where: { id: managerId },
    include: { user: { select: { fullName: true, email: true } } },
  });

  const members = await prisma.teamMember.findMany({
    where: { organizationId: user.organizationId, managerId },
    include: { user: { select: { fullName: true, isActive: true } } },
    orderBy: { employeeCode: "asc" },
  });

  const memberIds = members.map((m) => m.id);
  const selectedMemberId =
    sp.member_id && memberIds.includes(sp.member_id) ? sp.member_id : null;
  const scopedMemberIds = selectedMemberId ? [selectedMemberId] : memberIds;

  const [openJobs, candidates, interviews, targets, reports, refConfig, incentiveConfig, clients, closedJobsCount] =
    await Promise.all([
    prisma.jobRequirement.findMany({
      where: {
        organizationId: user.organizationId,
        NOT: { status: "CLOSED" },
      },
      select: { id: true, openings: true, status: true, deadline: true },
    }),
    prisma.candidate.findMany({
      where: {
        organizationId: user.organizationId,
        OR: [{ recruiterId: { in: memberIds } }, { sourcedByUserId: user.id }],
        sourcingDate: { gte: startDate, lte: endDate },
      },
      select: {
        id: true,
        recruiterId: true,
        sourcedByUserId: true,
        status: true,
        lifecycleStage: true,
        sourceType: true,
        sourceDetail: true,
        offeredAt: true,
        joinedDate: true,
        billedAt: true,
        invoiceRef: true,
        interviews: { select: { status: true, result: true } },
        attachments: { select: { id: true } },
      },
    }),
    prisma.interview.findMany({
      where: {
        organizationId: user.organizationId,
        scheduledById: { in: memberIds },
        NOT: { status: "CANCELLED" },
        interviewAt: {
          gte: new Date(`${startDate}T00:00:00`),
          lte: new Date(`${endDate}T23:59:59`),
        },
      },
      select: { id: true, scheduledById: true, status: true, result: true },
    }),
    prisma.recruitmentTarget.findMany({
      where: {
        organizationId: user.organizationId,
        teamMemberId: { in: memberIds },
      },
      orderBy: [{ updatedAt: "desc" }, { targetDate: "desc" }],
    }),
    prisma.dailyReport.findMany({
      where: { organizationId: user.organizationId, managerId, NOT: { status: "DRAFT" } },
      select: { status: true },
    }),
    prisma.referralConfig.findUnique({
      where: { organizationId: user.organizationId },
    }),
    prisma.incentiveConfig.findUnique({
      where: { organizationId: user.organizationId },
    }),
    prisma.client.findMany({
      where: { organizationId: user.organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.jobRequirement.count({
      where: { organizationId: user.organizationId, status: "CLOSED" },
    }),
  ]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const slaOverdueCount = openJobs.filter((j) => j.deadline && j.deadline < todayIso).length;
  const totalRequirement = openJobs.reduce((sum, j) => sum + j.openings, 0);
  const scopedCandidates = selectedMemberId
    ? candidates.filter((c) => c.recruiterId === selectedMemberId)
    : candidates;
  const scopedInterviews = interviews.filter((i) => scopedMemberIds.includes(i.scheduledById));

  const lifecycleStages = computeLifecycleMetrics(scopedCandidates);
  const stageMap = new Map(lifecycleStages.map((s) => [s.key, s.count]));

  const cvsSourced = scopedCandidates.length;
  const cvsWithAttachments = scopedCandidates.filter((c) => c.attachments.length > 0).length;
  const interviewsCount = scopedInterviews.length;
  const toBeInterviewedCount = stageMap.get("TO_BE_INTERVIEWED") ?? 0;
  const interviewedCount = stageMap.get("INTERVIEWED") ?? 0;
  const selectedCount = stageMap.get("TO_BE_JOINED") ?? 0;
  const joinedCount = stageMap.get("JOINED") ?? 0;
  const billedCount = stageMap.get("BILLED") ?? 0;
  const submittedCount = toBeInterviewedCount;
  const offeredCount = scopedCandidates.filter((c) => c.status === "OFFERED").length;
  const abscondedCount = scopedCandidates.filter((c) => c.status === "ABSCONDED").length;
  const achievedCount = joinedCount;
  const pendingBillingCount = Math.max(0, joinedCount - billedCount);
  const vendorSourcing = scopedCandidates.filter((c) => c.sourceType === "VENDOR").length;

  // Canonical Sourcing Channels distribution: always display all 5 required channels
  const CORE_CHANNELS = [
    "Field Sourcing",
    "Employee Referral",
    "Social Media",
    "Campus",
    "Drive",
  ];
  const channelCounts = new Map<string, number>(CORE_CHANNELS.map((ch) => [ch, 0]));
  for (const c of scopedCandidates) {
    const channel = mapToSourcingChannel(c.sourceType, c.sourceDetail);
    if (!channel) continue;
    channelCounts.set(channel, (channelCounts.get(channel) || 0) + 1);
  }
  const channelBreakdown = Array.from(channelCounts.entries())
    .filter(([label, count]) => CORE_CHANNELS.includes(label) || count > 0)
    .map(([label, count]) => ({ label, count }));

  const latestTargetMap = new Map<string, { sourcingTarget: number; targetDate: string }>();
  for (const t of targets) {
    if (!latestTargetMap.has(t.teamMemberId)) {
      latestTargetMap.set(t.teamMemberId, {
        sourcingTarget: t.sourcingTarget,
        targetDate: t.targetDate,
      });
    }
  }

  const memberRows = members.map((m) => {
    const mCands = candidates.filter((c) => c.recruiterId === m.id);
    const mSubmitted = mCands.filter((c) =>
      candidateMatchesLifecycleStage(c, "TO_BE_INTERVIEWED")
    ).length;
    const mIvs = interviews.filter((i) => i.scheduledById === m.id).length;
    const mSelected = mCands.filter(
      (c) =>
        ["TO_BE_JOINED", "SELECTED", "OFFERED", "JOINED", "BILLED"].includes(c.status) ||
        ["TO_BE_JOINED", "JOINED", "BILLED"].includes(c.lifecycleStage)
    ).length;
    const mOffered = mCands.filter((c) => c.status === "OFFERED").length;
    const mJoined = mCands.filter((c) => candidateMatchesLifecycleStage(c, "JOINED")).length;
    const mAchieved = mJoined;
    const mBilled = mCands.filter((c) => candidateMatchesLifecycleStage(c, "BILLED")).length;
    const latestTarget = latestTargetMap.get(m.id);
    const monthlyBase = latestTarget?.sourcingTarget ?? 60;
    const target = scaleMonthlyTarget(monthlyBase, startDate, endDate, activePreset);
    const achievementPct = target > 0 ? Math.round((mAchieved / target) * 1000) / 10 : 0;

    return {
      id: m.id,
      name: m.user.fullName,
      employeeCode: m.employeeCode,
      isActive: m.isActive && m.user.isActive,
      submitted: mSubmitted,
      offered: mOffered,
      billed: mBilled,
      joined: mJoined,
      selected: mSelected,
      cvsSourced: mCands.length,
      interviews: mIvs,
      target,
      monthlyTarget: monthlyBase,
      targetDate: latestTarget?.targetDate || null,
      achievementPct,
      isSelectedFilter: selectedMemberId === m.id,
    };
  });

  return (
    <ManagerDashboardClient
      managerName={manager?.user.fullName || user.fullName}
      department={manager?.department || "General Staffing"}
      startDate={startDate}
      endDate={endDate}
      activePreset={activePreset}
      selectedYear={selectedYear}
      selectedMemberId={selectedMemberId}
      lifecycleStages={lifecycleStages}
      clients={clients}
      referralConfig={{
        eligibilityDaysAfterDoj: refConfig?.eligibilityDaysAfterDoj ?? 30,
        paymentAmount: refConfig?.paymentAmount ?? 0,
        currency: refConfig?.currency || "INR",
        reminderLeadDays: refConfig?.reminderLeadDays ?? 3,
        isActive: refConfig?.isActive ?? true,
        notes: refConfig?.notes || "",
      }}
      incentiveConfig={{
        isActive: incentiveConfig?.isActive ?? true,
        presetName: incentiveConfig?.presetName || "Client Requirement Fulfilled Bonus",
        incentiveAmount: incentiveConfig?.incentiveAmount ?? 1500,
        perExtraCandidate: incentiveConfig?.perExtraCandidate ?? 0,
        currency: incentiveConfig?.currency || "INR",
        description:
          incentiveConfig?.description ||
          "Earned automatically when cumulative joined candidates fulfill the overall client requirement.",
      }}
      recruitingOverview={{
        activeJobs: openJobs.length,
        closedJobs: closedJobsCount,
        totalOpenings: totalRequirement,
        toBeInterviewed: toBeInterviewedCount,
        interviewsScheduled: interviewsCount,
        interviewsAttended: interviewedCount,
        selected: selectedCount,
        joined: joinedCount,
        achieved: achievedCount,
        billed: billedCount,
        slaOverdue: slaOverdueCount,
        submitted: submittedCount,
        offered: offeredCount,
        absconded: abscondedCount,
        pendingBilling: pendingBillingCount,
      }}
      sourcingChannelsOverview={{
        totalSourced: cvsSourced,
        withAttachments: cvsWithAttachments,
        channels: channelBreakdown,
      }}
      summary={{
        totalRecruiters: members.length,
        activeRecruiters: members.filter((m) => m.isActive && m.user.isActive).length,
        vendorSourcing,
        pendingApprovals: reports.filter((r) => r.status === "PENDING").length,
        approvedReports: reports.filter((r) => r.status === "APPROVED").length,
        returnedReports: reports.filter((r) => r.status === "RETURNED").length,
      }}
      memberRows={memberRows}
    />
  );
}
