import { prisma } from "@/lib/prisma";
import { getRecruiterWeekRange, getTodayIso } from "@/lib/utils";
import { computeLifecycleMetrics } from "@/lib/lifecycle";
import { evaluateInternalReferral } from "@/lib/referrals";
import type { SessionUser } from "@/lib/auth";

export async function loadRecruiterWorkspaceData(
  user: SessionUser,
  sp: { start_date?: string; end_date?: string; preset?: string }
) {
  if (!user.recruiterId || !user.recruiterManagerId) {
    return null;
  }

  const today = getTodayIso();
  const { weekStart, weekEnd } = getRecruiterWeekRange(today);

  // Resolve recruiter calendar/date filter (default: today)
  const preset = sp.preset || (sp.start_date || sp.end_date ? "custom" : "today");
  const currentYear = today.slice(0, 4);
  let filterStart = weekStart;
  let filterEnd = weekEnd;
  if (preset === "today") {
    filterStart = today;
    filterEnd = today;
  } else if (preset === "yesterday") {
    const y = new Date(`${today}T00:00:00`);
    y.setDate(y.getDate() - 1);
    const yIso = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, "0")}-${String(y.getDate()).padStart(2, "0")}`;
    filterStart = yIso;
    filterEnd = yIso;
  } else if (preset === "last_week") {
    const lwStart = new Date(`${weekStart}T00:00:00`);
    lwStart.setDate(lwStart.getDate() - 7);
    const lwEnd = new Date(lwStart);
    lwEnd.setDate(lwStart.getDate() + 6);
    filterStart = `${lwStart.getFullYear()}-${String(lwStart.getMonth() + 1).padStart(2, "0")}-${String(lwStart.getDate()).padStart(2, "0")}`;
    filterEnd = `${lwEnd.getFullYear()}-${String(lwEnd.getMonth() + 1).padStart(2, "0")}-${String(lwEnd.getDate()).padStart(2, "0")}`;
  } else if (preset === "this_month") {
    filterStart = `${today.slice(0, 7)}-01`;
    filterEnd = `${today.slice(0, 7)}-31`;
  } else if (preset === "last_month") {
    const nowDt = new Date(`${today}T00:00:00`);
    const lmStart = new Date(nowDt.getFullYear(), nowDt.getMonth() - 1, 1);
    const lmEnd = new Date(nowDt.getFullYear(), nowDt.getMonth(), 0);
    filterStart = `${lmStart.getFullYear()}-${String(lmStart.getMonth() + 1).padStart(2, "0")}-01`;
    filterEnd = `${lmEnd.getFullYear()}-${String(lmEnd.getMonth() + 1).padStart(2, "0")}-${String(lmEnd.getDate()).padStart(2, "0")}`;
  } else if (preset === "q1") {
    filterStart = `${currentYear}-01-01`;
    filterEnd = `${currentYear}-03-31`;
  } else if (preset === "q2") {
    filterStart = `${currentYear}-04-01`;
    filterEnd = `${currentYear}-06-30`;
  } else if (preset === "q3") {
    filterStart = `${currentYear}-07-01`;
    filterEnd = `${currentYear}-09-30`;
  } else if (preset === "q4") {
    filterStart = `${currentYear}-10-01`;
    filterEnd = `${currentYear}-12-31`;
  } else if (preset === "this_year") {
    filterStart = `${currentYear}-01-01`;
    filterEnd = `${currentYear}-12-31`;
  } else if (preset === "last_year") {
    const ly = String(Number(currentYear) - 1);
    filterStart = `${ly}-01-01`;
    filterEnd = `${ly}-12-31`;
  } else if (preset === "all_time") {
    filterStart = "2020-01-01";
    filterEnd = "2099-12-31";
  } else if (preset === "custom") {
    filterStart = sp.start_date || weekStart;
    filterEnd = sp.end_date || weekEnd;
  }

  const explicitAssignments = await prisma.clientTeamMemberAssignment.findMany({
    where: {
      organizationId: user.organizationId,
      teamMemberId: user.recruiterId,
      isActive: true,
    },
    select: { clientId: true },
  });
  const assignedClientIds = explicitAssignments.map((a) => a.clientId);

  const [
    clients,
    otherClients,
    jobs,
    vendors,
    candidates,
    myReports,
    latestWeeklyTarget,
    latestDailyTarget,
    manager,
    referrals,
    refConfig,
    incentiveConfig,
    myImportBatches,
  ] = await Promise.all([
    prisma.client.findMany({
      where: {
        organizationId: user.organizationId,
        id: { in: assignedClientIds.length > 0 ? assignedClientIds : ["__none__"] },
      },
      select: { id: true, name: true, location: true, designation: true, currentRequirement: true },
      orderBy: { name: "asc" },
    }),
    prisma.client.findMany({
      where: {
        organizationId: user.organizationId,
        NOT: { status: "CLOSED" },
        ...(assignedClientIds.length > 0 ? { id: { notIn: assignedClientIds } } : {}),
      },
      select: { id: true, name: true, location: true, designation: true },
      orderBy: { name: "asc" },
    }),
    prisma.jobRequirement.findMany({
      where: {
        organizationId: user.organizationId,
        NOT: { status: "CLOSED" },
      },
      select: { id: true, clientId: true, jobCode: true, title: true, location: true, openings: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.vendor.findMany({
      where: {
        organizationId: user.organizationId,
        status: "ACTIVE",
        approvalStatus: "APPROVED",
      },
      select: { id: true, name: true, invoiceableDays: true },
      orderBy: { name: "asc" },
    }),
    prisma.candidate.findMany({
      where: { organizationId: user.organizationId, recruiterId: user.recruiterId },
      include: {
        client: { select: { name: true } },
        jobRequirement: { select: { jobCode: true, title: true } },
        vendor: { select: { name: true, invoiceableDays: true } },
        attachments: {
          orderBy: { createdAt: "desc" },
          include: { uploadedBy: { select: { fullName: true } } },
        },
        interviews: { orderBy: { interviewAt: "desc" } },
        internalReferral: true,
      },
      orderBy: [{ sourcingDate: "desc" }, { createdAt: "desc" }],
    }),
    prisma.dailyReport.findMany({
      where: { organizationId: user.organizationId, recruiterId: user.recruiterId },
      orderBy: { reportDate: "desc" },
      take: 14,
    }),
    prisma.recruitmentTarget.findFirst({
      where: {
        organizationId: user.organizationId,
        teamMemberId: user.recruiterId,
        periodType: { in: ["MONTHLY", "WEEKLY"] },
      },
      orderBy: [{ updatedAt: "desc" }, { targetDate: "desc" }],
    }),
    prisma.recruitmentTarget.findFirst({
      where: {
        organizationId: user.organizationId,
        teamMemberId: user.recruiterId,
        periodType: "DAILY",
      },
      orderBy: { targetDate: "desc" },
    }),
    prisma.manager.findUnique({
      where: { id: user.recruiterManagerId },
      include: { user: { select: { fullName: true } } },
    }),
    prisma.internalReferral.findMany({
      where: { organizationId: user.organizationId, recruiterId: user.recruiterId },
      include: { candidate: { select: { candidateCode: true, joinedDate: true, status: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.referralConfig.findUnique({
      where: { organizationId: user.organizationId },
    }),
    prisma.incentiveConfig.findUnique({
      where: { organizationId: user.organizationId },
    }),
    prisma.importBatch.findMany({
      where: {
        organizationId: user.organizationId,
        importType: "SOURCED_CANDIDATES",
        uploadedById: user.id,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  const batchesByDate = new Map<
    string,
    Array<{
      id: string;
      fileName: string;
      hasStoredFile: boolean;
      totalRows: number;
      importedCount: number;
      createdAt: string;
    }>
  >();
  for (const b of myImportBatches) {
    const d = b.createdAt;
    const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (!batchesByDate.has(dateKey)) batchesByDate.set(dateKey, []);
    batchesByDate.get(dateKey)!.push({
      id: b.id,
      fileName: b.fileName,
      hasStoredFile: Boolean(b.storedFileName),
      totalRows: b.totalRows,
      importedCount: b.importedCount,
      createdAt: b.createdAt.toISOString(),
    });
  }

  const periodCandidates = candidates.filter(
    (c) => c.sourcingDate >= filterStart && c.sourcingDate <= filterEnd
  );

  const monthlyBase =
    latestWeeklyTarget?.sourcingTarget ??
    (latestDailyTarget?.sourcingTarget ? latestDailyTarget.sourcingTarget * 26 : 60);
  const dailyBase = Math.max(1, Math.round(monthlyBase / 26));
  const weeklyBase = Math.max(1, Math.round(monthlyBase / 4));
  const startDt = new Date(`${filterStart}T00:00:00`);
  const endDt = new Date(`${filterEnd}T00:00:00`);
  const rangeDays =
    Number.isNaN(startDt.getTime()) || Number.isNaN(endDt.getTime())
      ? 1
      : Math.max(1, Math.round((endDt.getTime() - startDt.getTime()) / 86400000) + 1);

  let weeklyTarget = monthlyBase;
  if (preset === "today" || preset === "yesterday") {
    weeklyTarget = dailyBase;
  } else if (preset === "this_week" || preset === "last_week") {
    weeklyTarget = weeklyBase;
  } else if (preset === "this_month" || preset === "last_month") {
    weeklyTarget = monthlyBase;
  } else if (["q1", "q2", "q3", "q4"].includes(preset)) {
    weeklyTarget = monthlyBase * 3;
  } else if (preset === "this_year" || preset === "last_year" || preset === "all_time") {
    weeklyTarget = monthlyBase * 12;
  } else if (preset === "custom") {
    weeklyTarget =
      rangeDays <= 1
        ? dailyBase
        : rangeDays <= 7
          ? weeklyBase
          : rangeDays <= 31
            ? monthlyBase
            : Math.max(1, Math.round((monthlyBase / 30) * rangeDays));
  }

  const weeklySourcedCount = periodCandidates.filter(
    (c) =>
      ["JOINED", "BILLED"].includes(c.status) ||
      ["JOINED", "BILLED"].includes(c.lifecycleStage || "")
  ).length;

  const assignedClientIdSet = new Set(clients.map((c) => c.id));
  const overallClientRequirement = clients.reduce((sum, cl) => {
    const openJobOpenings = jobs
      .filter((j) => j.clientId === cl.id)
      .reduce((jSum, j) => jSum + (j.openings || 0), 0);
    return sum + Math.max(cl.currentRequirement || 0, openJobOpenings);
  }, 0);

  const cumulativeJoinedCount = candidates.filter((c) => {
    const isJoinedOrBilled =
      ["JOINED", "BILLED"].includes(c.status) ||
      ["JOINED", "BILLED"].includes(c.lifecycleStage || "");
    if (!isJoinedOrBilled) return false;
    return assignedClientIdSet.size > 0 ? assignedClientIdSet.has(c.clientId) : true;
  }).length;

  const incActive = incentiveConfig?.isActive ?? true;
  const incBase = incentiveConfig?.incentiveAmount ?? 1500;
  const incPerExtra = incentiveConfig?.perExtraCandidate ?? 0;
  const extraAboveTarget = Math.max(0, cumulativeJoinedCount - overallClientRequirement);
  const incentiveUnlocked =
    incActive && overallClientRequirement > 0 && cumulativeJoinedCount >= overallClientRequirement;
  const incentiveEarnedAmount = incentiveUnlocked
    ? incBase + extraAboveTarget * incPerExtra
    : 0;

  const lifecycleStages = computeLifecycleMetrics(
    periodCandidates.map((c) => ({
      id: c.id,
      status: c.status,
      lifecycleStage: c.lifecycleStage,
      offeredAt: c.offeredAt,
      joinedDate: c.joinedDate,
      billedAt: c.billedAt,
      invoiceRef: c.invoiceRef,
      interviews: c.interviews.map((i) => ({ status: i.status, result: i.result })),
    }))
  );

  const defaultEligDays = refConfig?.eligibilityDaysAfterDoj ?? 30;
  const defaultLeadDays = refConfig?.reminderLeadDays ?? 3;
  const assignedOpenJobs = jobs.filter((j) => assignedClientIdSet.has(j.clientId));
  const joinedCnt = periodCandidates.filter((c) => ["JOINED", "BILLED"].includes(c.status)).length;
  const billedCnt = periodCandidates.filter((c) => c.status === "BILLED" || Boolean(c.billedAt)).length;
  const clientFulfilment = clients.map((cl) => {
    const clJobs = jobs.filter((j) => j.clientId === cl.id);
    const jobOpenings = clJobs.reduce((s, j) => s + (j.openings || 0), 0);
    const openings = Math.max(cl.currentRequirement || 0, jobOpenings);
    const joined = periodCandidates.filter(
      (c) => c.clientId === cl.id && ["JOINED", "BILLED"].includes(c.status)
    ).length;
    const fillRatePct =
      openings > 0 ? Math.min(100, Math.round((joined / openings) * 1000) / 10) : 0;
    const balance = Math.max(0, openings - joined);
    return {
      id: cl.id,
      name: cl.name,
      openReqsCount: clJobs.length,
      openings,
      joined,
      fillRatePct,
      balance,
    };
  });

  return {
    today,
    managerName: manager?.user.fullName || "Manager",
    dailyTarget: weeklyTarget,
    weeklyTargetInfo: {
      weekStart,
      weekEnd,
      weeklyTarget,
      weeklySourced: weeklySourcedCount,
      filterStart,
      filterEnd,
      activePreset: preset,
    },
    incentiveStatus: {
      unlocked: incentiveUnlocked,
      presetName: incentiveConfig?.presetName || "Client Requirement Fulfilled Bonus",
      earnedAmount: incentiveEarnedAmount,
      extraAboveTarget,
      cumulativeJoined: cumulativeJoinedCount,
      overallRequirement: overallClientRequirement,
      currency: incentiveConfig?.currency || "INR",
      description:
        incentiveConfig?.description ||
        "Earned automatically when your cumulative joined candidates fulfill the overall client requirement.",
    },
    lifecycleStages,
    referralConfig: {
      eligibilityDaysAfterDoj: defaultEligDays,
      paymentAmount: refConfig?.paymentAmount ?? 0,
      currency: refConfig?.currency || "INR",
      reminderLeadDays: defaultLeadDays,
    },
    referrals: referrals.map((r) => {
      const effDoj = r.doj || r.candidate.joinedDate || null;
      const evalRes = evaluateInternalReferral({
        doj: effDoj,
        eligibilityDays: r.eligibilityDaysSnapshot ?? defaultEligDays,
        reminderLeadDays: defaultLeadDays,
        currentPaymentStatus: r.paymentStatus,
      });
      return {
        id: r.id,
        candidateCode: r.candidate.candidateCode,
        referringEmployeeCode: r.referringEmployeeCode,
        referringEmployeeName: r.referringEmployeeName,
        referredCandidateName: r.referredCandidateName,
        referredCandidateMobile: r.referredCandidateMobile,
        doj: effDoj || "",
        eligibleDate: evalRes.eligibleDate || "",
        paymentAmount: r.paymentAmountSnapshot ?? refConfig?.paymentAmount ?? 0,
        currency: refConfig?.currency || "INR",
        paymentStatus:
          r.paymentStatus === "PAID" || r.paymentStatus === "INELIGIBLE"
            ? r.paymentStatus
            : evalRes.computedStatus,
        reminderDue: evalRes.reminderDue,
        summary: evalRes.summary,
      };
    }),
    todayStats: {
      sourcedToday: periodCandidates.length,
      submittedTotal: periodCandidates.filter((c) => c.status === "SUBMITTED").length,
      abscondedTotal: periodCandidates.filter((c) => c.status === "ABSCONDED").length,
      assignedClientsCount: clients.length,
      openReqsCount: assignedOpenJobs.length,
      assignedOpenings: assignedOpenJobs.reduce((s, j) => s + (j.openings || 0), 0),
      scheduledInterviewsCount: periodCandidates.reduce(
        (s, c) => s + c.interviews.filter((i) => i.status === "SCHEDULED").length,
        0
      ),
      pendingBillingCount: Math.max(0, joinedCnt - billedCnt),
      cvsAttachedTotal: periodCandidates.filter((c) => c.attachments.length > 0).length,
      interviewsTotal: periodCandidates.reduce((s, c) => s + c.interviews.length, 0),
      selectedTotal: periodCandidates.filter(
        (c) =>
          ["TO_BE_JOINED", "SELECTED", "OFFERED", "JOINED", "BILLED"].includes(c.status) ||
          ["TO_BE_JOINED", "JOINED", "BILLED"].includes(c.lifecycleStage)
      ).length,
      offeredTotal: periodCandidates.filter((c) => c.status === "OFFERED").length,
      joinedTotal: joinedCnt,
    },
    clients,
    clientFulfilment,
    otherClients,
    jobs,
    vendors,
    initialCandidates: candidates.map((c) => ({
      id: c.id,
      candidateCode: c.candidateCode,
      fullName: c.fullName,
      mobile: c.mobile,
      alternateMobile: c.alternateMobile || "",
      email: c.email,
      gender: c.gender || "",
      age: c.age ?? null,
      address: c.address || "",
      qualification: c.qualification || "",
      department: c.department || "",
      clientId: c.clientId,
      clientName: c.client.name,
      jobRequirementId: c.jobRequirementId,
      jobCode: c.jobRequirement.jobCode,
      jobTitle: c.jobRequirement.title,
      workLocation: c.workLocation,
      experienceYears: c.experienceYears,
      sourceType: c.sourceType,
      sourceDetail: c.sourceDetail || "",
      vendorId: c.vendorId || "",
      vendorName: c.vendor?.name || null,
      vendorInvoiceableDays: c.vendor?.invoiceableDays ?? null,
      vendorInvoiceableDaysSnapshot: c.vendorInvoiceableDaysSnapshot ?? null,
      lifecycleStage: c.lifecycleStage || "SOURCED",
      status: c.status,
      finalStatus: c.finalStatus || "",
      sourcingDate: c.sourcingDate,
      joinedDate: c.joinedDate || "",
      billedAt: c.billedAt ? c.billedAt.toISOString() : null,
      invoiceRef: c.invoiceRef || "",
      interviews: c.interviews.map((i) => ({ status: i.status, result: i.result })),
      remarks: c.remarks,
      interviewDate: c.interviews[0]?.interviewAt
        ? c.interviews[0].interviewAt.toISOString().slice(0, 10)
        : c.sourcingDate,
      interviewMode: c.interviews[0]?.mode || "IN_PERSON",
      interviewStatus: c.interviews[0]?.status || "SCHEDULED",
      attachment: c.attachments[0]
        ? {
            id: c.attachments[0].id,
            originalName: c.attachments[0].originalName,
            mimeType: c.attachments[0].mimeType,
            sizeBytes: c.attachments[0].sizeBytes,
            uploadedByName: c.attachments[0].uploadedBy?.fullName || user.fullName,
            createdAt: c.attachments[0].createdAt.toISOString(),
          }
        : null,
    })),
    myReports: myReports.map((r) => ({
      id: r.id,
      reportDate: r.reportDate,
      totalSourced: r.totalSourced,
      interviewsScheduled: r.interviewsScheduled,
      selected: r.selected,
      joined: r.joined,
      achievementPct: r.achievementPct,
      status: r.status,
      remarks: r.remarks || "",
      managerRemarks: r.managerRemarks,
      bulkFiles: batchesByDate.get(r.reportDate) || [],
    })),
  };
}
