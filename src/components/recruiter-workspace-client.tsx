"use client";

import { HeaderProfileAvatar } from "./header-profile-avatar";

import { TablePagination } from "./table-pagination";
import { TargetSummaryCard } from "./target-summary-card";
import { ReportBuilderModal } from "./report-builder-modal";
import { StatDrilldownModal, type StatDrilldownData } from "./stat-drilldown-modal";

import React, { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRightLeft,
  Award,
  BellRing,
  Briefcase,
  Building2,
  CalendarCheck,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit2,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Filter,
  Lock,
  Paperclip,
  Plus,
  Receipt,
  Search,
  Send,
  Target,
  Trash2,
  Upload,
  UserCheck,
  UserSearch,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  ACTIVE_CANDIDATE_STATUS_OPTIONS,
  ACTIVE_SOURCE_TYPE_OPTIONS,
  CANDIDATE_STATUS_LABELS,
  FINAL_STATUS_OPTIONS,
  formatFileSize,
  GENDER_OPTIONS,
  REFERRAL_SUB_OPTIONS,
  SOCIAL_MEDIA_SUB_OPTIONS,
  SOURCE_TYPE_LABELS,
} from "@/lib/utils";
import type { LifecycleStageKey, LifecycleStageMetric } from "@/lib/lifecycle";
import { candidateMatchesLifecycleStage, LIFECYCLE_STAGES } from "@/lib/lifecycle";
import { evaluateVendorInvoiceability } from "@/lib/invoiceable";
import { RecruitmentLifecycle } from "./recruitment-lifecycle";
import { BulkSourcedUploadDrawer } from "./bulk-sourced-upload-modal";
import { CvPreviewModal, type CvAttachmentPreview } from "./cv-preview-modal";
import {
  Button,
  Card,
  ConfirmDialog,
  Drawer,
  EmptyState,
  FormField,
  Input,
  KpiCard,
  Modal,
  Select,
  StatusBadge,
  Textarea,
} from "./ui/primitives";

interface RecruiterCandidateRow {
  id: string;
  candidateCode: string;
  fullName: string;
  mobile: string;
  alternateMobile: string;
  email: string;
  gender: string;
  age: number | null;
  address: string;
  qualification: string;
  department: string;
  clientId: string;
  clientName: string;
  jobRequirementId: string;
  jobCode: string;
  jobTitle: string;
  workLocation: string;
  experienceYears: number;
  sourceType: string;
  sourceDetail: string;
  vendorId: string;
  vendorName: string | null;
  vendorInvoiceableDays: number | null;
  vendorInvoiceableDaysSnapshot: number | null;
  lifecycleStage: string;
  status: string;
  finalStatus: string;
  sourcingDate: string;
  joinedDate: string;
  billedAt?: string | null;
  invoiceRef?: string;
  interviews?: Array<{ status: string; result?: string | null }>;
  remarks: string;
  interviewDate: string;
  interviewMode: string;
  interviewStatus: string;
  attachment: {
    id: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    uploadedByName: string;
    createdAt: string;
  } | null;
}

interface ReferralItem {
  id: string;
  candidateCode: string;
  referringEmployeeCode: string;
  referringEmployeeName: string;
  referredCandidateName: string;
  referredCandidateMobile: string;
  doj: string;
  eligibleDate: string;
  paymentAmount: number;
  currency: string;
  paymentStatus: string;
  reminderDue: boolean;
  summary: string;
}

const PAGE_SIZE = 20;

export function RecruiterWorkspaceClient({
  mode = "full",
  initialStage = "ALL",
  initialHasPeriodFilter = false,
  today,
  managerName,
  dailyTarget,
  weeklyTargetInfo,
  incentiveStatus,
  lifecycleStages,
  referralConfig,
  referrals,
  todayStats,
  clients,
  clientFulfilment = [],
  otherClients = [],
  jobs,
  vendors,
  initialCandidates,
  myReports,
}: {
  mode?: "overview" | "pipeline" | "full";
  initialStage?: string;
  initialHasPeriodFilter?: boolean;
  today: string;
  managerName: string;
  dailyTarget: number;
  weeklyTargetInfo?: {
    weekStart: string;
    weekEnd: string;
    weeklyTarget: number;
    weeklySourced: number;
    filterStart: string;
    filterEnd: string;
    activePreset: string;
  };
  incentiveStatus?: {
    unlocked: boolean;
    presetName: string;
    earnedAmount: number;
    extraAboveTarget: number;
    cumulativeJoined?: number;
    overallRequirement?: number;
    currency: string;
    description: string;
  };
  lifecycleStages: LifecycleStageMetric[];
  referralConfig: {
    eligibilityDaysAfterDoj: number;
    paymentAmount: number;
    currency: string;
    reminderLeadDays: number;
  };
  referrals: ReferralItem[];
  todayStats: {
    sourcedToday: number;
    submittedTotal?: number;
    abscondedTotal?: number;
    assignedClientsCount?: number;
    openReqsCount?: number;
    assignedOpenings?: number;
    scheduledInterviewsCount?: number;
    pendingBillingCount?: number;
    cvsAttachedTotal: number;
    interviewsTotal: number;
    selectedTotal: number;
    offeredTotal?: number;
    joinedTotal: number;
  };
  clients: Array<{ id: string; name: string; location: string; designation: string }>;
  clientFulfilment?: Array<{
    id: string;
    name: string;
    openReqsCount: number;
    openings: number;
    joined: number;
    fillRatePct: number;
    balance: number;
  }>;
  otherClients?: Array<{ id: string; name: string; location: string; designation: string }>;
  jobs: Array<{ id: string; clientId: string; jobCode: string; title: string; location: string; openings?: number }>;
  vendors: Array<{ id: string; name: string; invoiceableDays: number | null }>;
  initialCandidates: RecruiterCandidateRow[];
  myReports: Array<{
    id: string;
    reportDate: string;
    totalSourced: number;
    interviewsScheduled: number;
    selected: number;
    joined: number;
    achievementPct: number;
    status: string;
    remarks?: string;
    managerRemarks: string;
    bulkFiles?: Array<{
      id: string;
      fileName: string;
      hasStoredFile: boolean;
      totalRows: number;
      importedCount: number;
      createdAt: string;
    }>;
  }>;
}) {
  const router = useRouter();
  const [candidates, setCandidates] = useState<RecruiterCandidateRow[]>(initialCandidates);
  const [filterStartDate, setFilterStartDate] = useState(
    weeklyTargetInfo?.filterStart || today
  );
  const [filterEndDate, setFilterEndDate] = useState(
    weeklyTargetInfo?.filterEnd || today
  );
  const [dateFilterOpen, setDateFilterOpen] = useState(false);
  const [draftPreset, setDraftPreset] = useState(
    weeklyTargetInfo?.activePreset || "today"
  );
  const [showIncentiveBanner, setShowIncentiveBanner] = useState(true);
  React.useEffect(() => {
    if (!incentiveStatus?.unlocked) return;
    const timer = setTimeout(() => {
      setShowIncentiveBanner(false);
    }, 10000);
    return () => clearTimeout(timer);
  }, [incentiveStatus?.unlocked]);
  const [entryHovered, setEntryHovered] = useState(false);
  const [entryFocused, setEntryFocused] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [clientPage, setClientPage] = useState(1);
  const [drilldown, setDrilldown] = useState<StatDrilldownData | null>(null);
  const entryCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showTableFilters, setShowTableFilters] = useState(false);
  const todayReportRow = useMemo(
    () => myReports.find((r) => r.reportDate === today) || null,
    [myReports, today]
  );
  const [bulkOpen, setBulkOpen] = useState(false);
  const [cvQuickUploadOpen, setCvQuickUploadOpen] = useState(false);
  const [showAdditionalDetails, setShowAdditionalDetails] = useState(false);
  const [submittingEntry, setSubmittingEntry] = useState(false);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [uploadingRowId, setUploadingRowId] = useState<string | null>(null);
  const [lookingUpEmp, setLookingUpEmp] = useState(false);

  // Centralized duplicate candidate check & reassignment request state
  const [checkingDup, setCheckingDup] = useState(false);
  const [dupCheck, setDupCheck] = useState<{
    found: boolean;
    isActiveLocked: boolean;
    match: {
      id: string;
      candidateCode: string;
      fullName: string;
      mobile: string;
      email: string;
      lifecycleStage: string;
      lifecycleStageLabel: string;
      status: string;
      clientName: string;
      jobCode: string;
      jobTitle: string;
      ownerName: string;
      sourcingDate: string;
    } | null;
  } | null>(null);
  const [reassignDrawerOpen, setReassignDrawerOpen] = useState(false);
  const [reassignReason, setReassignReason] = useState("");
  const [submittingReassign, setSubmittingReassign] = useState(false);

  // Table search, filter & sort (capped to latest 10 records)
  const resolvedInitialStatus =
    initialStage && initialStage !== "ALL" && initialStage !== "SOURCED"
      ? initialStage === "TO_BE_INTERVIEWED"
        ? "SUBMITTED"
        : initialStage === "TO_BE_JOINED"
          ? "SELECTED"
          : initialStage
      : "";
  const isLifecycleStage =
    initialStage &&
    ["SOURCED", "TO_BE_INTERVIEWED", "INTERVIEWED", "TO_BE_JOINED", "JOINED", "BILLED"].includes(
      initialStage
    );
  const [tableLifecycleStage, setTableLifecycleStage] = useState<LifecycleStageKey | "">(
    isLifecycleStage ? (initialStage as LifecycleStageKey) : ""
  );
  const [tableSearch, setTableSearch] = useState("");
  const [tableClientFilter, setTableClientFilter] = useState("");
  const [tableStatusFilter, setTableStatusFilter] = useState(
    !isLifecycleStage ? resolvedInitialStatus : ""
  );
  const [tableDateFrom, setTableDateFrom] = useState(
    initialHasPeriodFilter ? weeklyTargetInfo?.filterStart || "" : ""
  );
  const [tableDateTo, setTableDateTo] = useState(
    initialHasPeriodFilter ? weeklyTargetInfo?.filterEnd || "" : ""
  );
  const [tableSort, setTableSort] = useState("date_desc");
  const [draftTableClient, setDraftTableClient] = useState("");
  const [draftTableStatus, setDraftTableStatus] = useState(resolvedInitialStatus);
  const [draftTableDateFrom, setDraftTableDateFrom] = useState(
    initialHasPeriodFilter ? weeklyTargetInfo?.filterStart || "" : ""
  );
  const [draftTableDateTo, setDraftTableDateTo] = useState(
    initialHasPeriodFilter ? weeklyTargetInfo?.filterEnd || "" : ""
  );
  const [draftTableSort, setDraftTableSort] = useState("date_desc");

  // Bulk status update selection state
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<string[]>([]);
  const [bulkStatusTarget, setBulkStatusTarget] = useState("TO_BE_INTERVIEWED");
  const [bulkJoinedDate, setBulkJoinedDate] = useState(today);
  const [updatingBulkStatus, setUpdatingBulkStatus] = useState(false);

  const [editingEntry, setEditingEntry] = useState<RecruiterCandidateRow | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editCvFile, setEditCvFile] = useState<File | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: "",
    mobile: "",
    alternateMobile: "",
    email: "",
    gender: "",
    age: "",
    address: "",
    qualification: "",
    department: "",
    clientId: "",
    jobRequirementId: "",
    workLocation: "",
    experienceYears: "0",
    sourceType: "FIELD_SOURCING",
    sourceDetail: "",
    vendorId: "",
    interviewDate: today,
    interviewMode: "IN_PERSON",
    lifecycleStage: "SOURCED",
    status: "SOURCED",
    finalStatus: "",
    joinedDate: "",
    remarks: "",
  });

  const [deleteTarget, setDeleteTarget] = useState<RecruiterCandidateRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reportRemarks, setReportRemarks] = useState("");
  const [previewReportId, setPreviewReportId] = useState<string | null>(null);
  const [previewCv, setPreviewCv] = useState<CvAttachmentPreview | null>(null);
  const [excelPreview, setExcelPreview] = useState<{
    batchId: string;
    fileName: string;
    totalRows: number;
    headers: string[];
    rows: Record<string, string>[];
  } | null>(null);
  const [loadingExcelPreview, setLoadingExcelPreview] = useState(false);

  async function handlePreviewBulkExcel(batchId: string) {
    setLoadingExcelPreview(true);
    try {
      const res = await fetch(`/api/reports/bulk-file/${batchId}?preview=1`);
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not load Excel preview.");
      } else {
        setExcelPreview({ batchId, ...data });
      }
    } catch {
      toast.error("Network error loading Excel preview.");
    } finally {
      setLoadingExcelPreview(false);
    }
  }

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [cvParseScore, setCvParseScore] = useState<{
    score: number;
    grade: "High" | "Medium" | "Low";
    issues: string[];
  } | null>(null);
  const [parsingCv, setParsingCv] = useState(false);

  const [form, setForm] = useState({
    fullName: "",
    mobile: "",
    alternateMobile: "",
    email: "",
    gender: "",
    age: "",
    address: "",
    qualification: "",
    department: "",
    clientId: clients[0]?.id || "",
    otherClientId: "",
    jobRequirementId: "",
    otherJobRequirementId: "",
    workLocation: clients[0]?.location || "",
    experienceYears: "0",
    sourceType: "FIELD_SOURCING",
    sourceDetail: "",
    vendorId: "",
    referringEmployeeCode: "",
    referringEmployeeName: "",
    interviewDate: "",
    interviewMode: "IN_PERSON",
    status: "SOURCED",
    finalStatus: "",
    joinedDate: "",
    remarks: "",
  });

  // Auto-save candidate entry & daily report remarks to localStorage draft (survives page refresh)
  const ENTRY_DRAFT_KEY = "gsms_recruiter_candidate_draft_v1";
  const REPORT_REMARKS_DRAFT_KEY = "gsms_recruiter_report_remarks_draft_v1";
  const [draftHydrated, setDraftHydrated] = useState(false);

  React.useEffect(() => {
    try {
      const savedEntry = window.localStorage.getItem(ENTRY_DRAFT_KEY);
      if (savedEntry) {
        const parsed = JSON.parse(savedEntry);
        if (parsed && typeof parsed === "object") {
          setForm((prev) => ({ ...prev, ...parsed }));
        }
      }
      const savedRemarks = window.localStorage.getItem(REPORT_REMARKS_DRAFT_KEY);
      if (savedRemarks) {
        setReportRemarks(savedRemarks);
      }
    } catch {
      // ignore storage access errors
    } finally {
      setDraftHydrated(true);
    }
  }, []);

  React.useEffect(() => {
    if (!draftHydrated) return;
    const persistDrafts = () => {
      try {
        const hasTyped = Boolean(
          form.fullName.trim() ||
            form.mobile.trim() ||
            form.email.trim() ||
            form.address.trim() ||
            form.qualification.trim() ||
            form.department.trim() ||
            form.remarks.trim()
        );
        if (hasTyped) {
          window.localStorage.setItem(ENTRY_DRAFT_KEY, JSON.stringify(form));
        } else {
          window.localStorage.removeItem(ENTRY_DRAFT_KEY);
        }
        if (reportRemarks.trim()) {
          window.localStorage.setItem(REPORT_REMARKS_DRAFT_KEY, reportRemarks);
        } else {
          window.localStorage.removeItem(REPORT_REMARKS_DRAFT_KEY);
        }
      } catch {
        // ignore storage quota errors
      }
    };
    persistDrafts();
    window.addEventListener("beforeunload", persistDrafts);
    window.addEventListener("pagehide", persistDrafts);
    return () => {
      window.removeEventListener("beforeunload", persistDrafts);
      window.removeEventListener("pagehide", persistDrafts);
    };
  }, [form, reportRemarks, draftHydrated]);

  const isInternalReferralSelected =
    form.sourceType === "INTERNAL_REFERRAL" ||
    (form.sourceType === "REFERRAL" && form.sourceDetail === "Internal Referral");

  const effectiveClientId = form.otherClientId || form.clientId;
  const allClients = useMemo(() => [...clients, ...otherClients], [clients, otherClients]);

  const filteredJobs = useMemo(
    () => jobs.filter((j) => j.clientId === form.clientId),
    [jobs, form.clientId]
  );

  const otherFilteredJobs = useMemo(
    () => jobs.filter((j) => j.clientId === form.otherClientId),
    [jobs, form.otherClientId]
  );

  const editFilteredJobs = useMemo(
    () => jobs.filter((j) => j.clientId === editForm.clientId),
    [jobs, editForm.clientId]
  );

  const todayReport = myReports.find((r) => r.reportDate === today);

  const [reportsPage, setReportsPage] = useState(1);
  const filteredReports = useMemo(() => {
    const start = weeklyTargetInfo?.filterStart || "";
    const end = weeklyTargetInfo?.filterEnd || "";
    if (!start && !end) return myReports;
    return myReports.filter(
      (r) => (!start || r.reportDate >= start) && (!end || r.reportDate <= end)
    );
  }, [myReports, weeklyTargetInfo?.filterStart, weeklyTargetInfo?.filterEnd]);
  const safeReportsPage = Math.min(
    reportsPage,
    Math.max(1, Math.ceil(filteredReports.length / 10))
  );
  const latestReports = filteredReports.slice(
    (safeReportsPage - 1) * 10,
    safeReportsPage * 10
  );

  // Filtered, sorted & paginated candidates for My Sourced Candidates table
  const filteredCandidates = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    const list = candidates.filter((c) => {
      if (tableClientFilter && c.clientId !== tableClientFilter) return false;
      if (tableLifecycleStage && !tableStatusFilter) {
        if (!candidateMatchesLifecycleStage(c, tableLifecycleStage)) return false;
      } else if (tableStatusFilter && c.status !== tableStatusFilter) {
        return false;
      }
      if (tableDateFrom && c.sourcingDate < tableDateFrom) return false;
      if (tableDateTo && c.sourcingDate > tableDateTo) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.candidateCode.toLowerCase().includes(q) ||
        c.mobile.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.clientName.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q) ||
        (c.sourceDetail || "").toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (tableSort === "name_asc") return a.fullName.localeCompare(b.fullName);
      if (tableSort === "client_asc") return a.clientName.localeCompare(b.clientName);
      if (tableSort === "doj_desc") return (b.joinedDate || "").localeCompare(a.joinedDate || "");
      return b.sourcingDate.localeCompare(a.sourcingDate);
    });
  }, [candidates, tableSearch, tableClientFilter, tableStatusFilter, tableDateFrom, tableDateTo, tableSort]);

  // Show 10 records per page in My Sourced Candidates with pagination
  const [candidatesPage, setCandidatesPage] = useState(1);
  const safeCandidatesPage = Math.min(
    candidatesPage,
    Math.max(1, Math.ceil(filteredCandidates.length / 10))
  );
  const latestCandidates = filteredCandidates.slice(
    (safeCandidatesPage - 1) * 10,
    safeCandidatesPage * 10
  );

  function handleRemoveCv() {
    setCvFile(null);
    setCvParseScore(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setForm((prev) => ({
      ...prev,
      fullName: "",
      mobile: "",
      alternateMobile: "",
      email: "",
      gender: "",
      age: "",
      address: "",
      qualification: "",
      department: "",
      experienceYears: "0",
      referringEmployeeCode: "",
      referringEmployeeName: "",
      joinedDate: "",
      finalStatus: "",
      remarks: "",
    }));
    setDupCheck(null);
    try {
      window.localStorage.removeItem(ENTRY_DRAFT_KEY);
    } catch {
      // ignore
    }
    toast.info("CV removed and form fields cleared.");
  }

  async function handleSelectNewCv(file: File | null) {
    if (!file) {
      setCvFile(null);
      setCvParseScore(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("CV file exceeds the 5 MB limit.");
      return;
    }
    setCvFile(file);
    setCvParseScore(null);

    // Deterministic PDF / DOCX / TXT CV parser autofill
    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".pdf") && !lower.endsWith(".docx") && !lower.endsWith(".txt")) {
      return;
    }

    setParsingCv(true);
    try {
      const fd = new FormData();
      fd.append("cv", file);
      const res = await fetch("/api/candidates/parse-cv", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast.warning(data.error || "CV attached, but auto-fill could not read the file.");
        return;
      }
      if (data.parseScore) {
        setCvParseScore(data.parseScore);
      }
      if (data.warning) {
        toast.warning(data.warning);
        return;
      }
      const p = data.parsed;
      if (!p) return;

      const filledLabels: string[] = [];
      setForm((prev) => {
        const next = { ...prev };
        if (p.fullName && !prev.fullName.trim()) {
          next.fullName = p.fullName;
          filledLabels.push("Name");
        }
        if (p.mobile && !prev.mobile.trim()) {
          next.mobile = p.mobile;
          filledLabels.push("Mobile");
        }
        if (p.alternateMobile && !prev.alternateMobile.trim()) {
          next.alternateMobile = p.alternateMobile;
          filledLabels.push("Alt Mobile");
        }
        if (p.email && !prev.email.trim()) {
          next.email = p.email;
          filledLabels.push("Email");
        }
        if (p.gender && !prev.gender) {
          next.gender = p.gender;
          filledLabels.push("Gender");
        }
        if (p.age && !prev.age.trim()) {
          next.age = p.age;
          filledLabels.push("Age");
        }
        if (p.experienceYears && (prev.experienceYears === "0" || !prev.experienceYears.trim())) {
          next.experienceYears = p.experienceYears;
          filledLabels.push("Experience");
        }
        if (p.address && !prev.address.trim()) {
          next.address = p.address;
          filledLabels.push("Address");
        }
        if (p.qualification && !prev.qualification.trim()) {
          next.qualification = p.qualification;
          filledLabels.push("Qualification");
        }
        return next;
      });

      if (p.mobile) {
        handleCheckDuplicate(p.mobile, p.email || "");
      }

      if (filledLabels.length > 0) {
        const sc = data.parseScore as { score: number; grade: string; issues: string[] } | undefined;
        if (sc && sc.score < 80) {
          toast.warning(
            `Parsed CV (${sc.score}% ${sc.grade}) — review ${sc.issues.slice(0, 2).join(", ")}.`
          );
        } else {
          toast.success(
            `Auto-filled from CV${sc ? ` (${sc.score}% ${sc.grade})` : ""}: ${filledLabels.join(", ")}.`
          );
        }
      } else {
        toast.info("CV attached. All extracted fields were already populated.");
      }
    } catch {
      toast.warning("CV attached, but auto-fill encountered a network error.");
    } finally {
      setParsingCv(false);
    }
  }

  async function handleCheckDuplicate(mobileVal: string, emailVal?: string) {
    const cleanMobile = mobileVal.trim();
    const cleanEmail = (emailVal || "").trim();
    if (cleanMobile.length < 7 && !cleanEmail) {
      setDupCheck(null);
      return;
    }
    setCheckingDup(true);
    try {
      const qs = new URLSearchParams();
      if (cleanMobile) qs.set("mobile", cleanMobile);
      if (cleanEmail) qs.set("email", cleanEmail);
      const res = await fetch(`/api/candidates/check-duplicate?${qs.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setDupCheck(data);
      }
    } catch {
      // ignore transient network check errors
    } finally {
      setCheckingDup(false);
    }
  }

  async function handleSubmitReassignment(e: React.FormEvent) {
    e.preventDefault();
    if (!dupCheck?.match || !effectiveClientId) {
      toast.error("Select a target client before requesting reassignment.");
      return;
    }
    if (reassignReason.trim().length < 5) {
      toast.error("Please enter a brief justification (at least 5 characters).");
      return;
    }
    setSubmittingReassign(true);
    try {
      const res = await fetch("/api/candidates/reassignment-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidateId: dupCheck.match.id,
          targetClientId: effectiveClientId,
          targetJobId: form.jobRequirementId || undefined,
          reason: reassignReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not submit reassignment request.");
      } else {
        toast.success("Reassignment request sent to Manager for approval.");
        setReassignDrawerOpen(false);
        setReassignReason("");
      }
    } catch {
      toast.error("Network error submitting reassignment request.");
    } finally {
      setSubmittingReassign(false);
    }
  }

  async function handleLookupEmployee() {
    const code = form.referringEmployeeCode.trim();
    if (!code) {
      toast.error("Enter a Referring Employee Code first.");
      return;
    }
    setLookingUpEmp(true);
    try {
      const res = await fetch(`/api/employees/lookup?code=${encodeURIComponent(code)}`);
      const data = await res.json();
      if (!res.ok || !data.found) {
        toast.error(data.error || "Employee code not found.");
        setForm((prev) => ({ ...prev, referringEmployeeName: "" }));
      } else {
        setForm((prev) => ({
          ...prev,
          referringEmployeeCode: data.employee.code,
          referringEmployeeName: data.employee.name,
        }));
        toast.success(`Verified referring employee: ${data.employee.name} (${data.employee.code}).`);
      }
    } catch {
      toast.error("Failed to look up employee code.");
    } finally {
      setLookingUpEmp(false);
    }
  }

  async function handleAddEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!form.fullName.trim() || !form.mobile.trim() || !effectiveClientId) {
      toast.error("Candidate Name, Mobile Number, and a Client (Assigned or Other) are required.");
      return;
    }
    if (isInternalReferralSelected && !form.referringEmployeeCode.trim()) {
      toast.error("Referring Employee Code is required for Internal Referral.");
      return;
    }

    setSubmittingEntry(true);
    try {
      const fd = new FormData();
      fd.append("fullName", form.fullName.trim());
      fd.append("mobile", form.mobile.trim());
      if (form.alternateMobile.trim()) fd.append("alternateMobile", form.alternateMobile.trim());
      fd.append("email", form.email.trim());
      if (form.gender) fd.append("gender", form.gender);
      if (form.age.trim()) fd.append("age", form.age.trim());
      if (form.address.trim()) fd.append("address", form.address.trim());
      if (form.qualification.trim()) fd.append("qualification", form.qualification.trim());
      if (form.department.trim()) fd.append("department", form.department.trim());
      fd.append("clientId", effectiveClientId);
      const effectiveJobId = form.otherClientId ? form.otherJobRequirementId : form.jobRequirementId;
      if (effectiveJobId) fd.append("jobRequirementId", effectiveJobId);
      fd.append("workLocation", form.workLocation.trim());
      fd.append("experienceYears", form.experienceYears || "0");
      fd.append("sourceType", form.sourceType);
      if (form.sourceDetail) fd.append("sourceDetail", form.sourceDetail);
      if (form.sourceType === "VENDOR" && form.vendorId) fd.append("vendorId", form.vendorId);
      if (isInternalReferralSelected) {
        fd.append("referringEmployeeCode", form.referringEmployeeCode.trim());
        if (form.referringEmployeeName.trim()) {
          fd.append("referringEmployeeName", form.referringEmployeeName.trim());
        }
      }
      // Initial status & lifecycleStage are auto-assigned as SOURCED by the backend
      if (form.finalStatus) fd.append("finalStatus", form.finalStatus);
      if (form.joinedDate) fd.append("joinedDate", form.joinedDate);
      if (form.interviewDate) fd.append("interviewDate", form.interviewDate);
      fd.append("interviewMode", form.interviewMode);
      fd.append("remarks", form.remarks.trim());
      if (cvFile) fd.append("cv", cvFile);

      const res = await fetch("/api/candidates", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409 && data.existingCandidate) {
          setDupCheck({
            found: true,
            isActiveLocked: true,
            match: {
              id: data.existingCandidate.id,
              candidateCode: data.existingCandidate.candidateCode,
              fullName: data.existingCandidate.fullName,
              mobile: form.mobile.trim(),
              email: form.email.trim(),
              lifecycleStage: data.existingCandidate.lifecycleStage,
              lifecycleStageLabel: data.existingCandidate.lifecycleStage,
              status: data.existingCandidate.lifecycleStage,
              clientName: data.existingCandidate.clientName,
              jobCode: "",
              jobTitle: data.existingCandidate.jobTitle,
              ownerName: data.existingCandidate.ownerName,
              sourcingDate: "",
            },
          });
        }
        toast.error(data.error || "Could not log candidate.");
        setSubmittingEntry(false);
        return;
      }

      if (data.duplicateWarning) toast.warning(data.duplicateWarning);
      if (data.invoiceableWarning) toast.warning(data.invoiceableWarning);
      toast.success(
        cvFile
          ? `Logged ${data.candidate.fullName} with CV attached.`
          : `Logged candidate ${data.candidate.fullName}.`
      );

      const c = data.candidate;
      const newRow: RecruiterCandidateRow = {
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
        experienceYears: c.experienceYears ?? 0,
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
        remarks: c.remarks || "",
        interviewDate: c.interviews?.[0]?.interviewAt
          ? String(c.interviews[0].interviewAt).slice(0, 10)
          : c.sourcingDate,
        interviewMode: c.interviews?.[0]?.mode || "IN_PERSON",
        interviewStatus: c.interviews?.[0]?.status || "SCHEDULED",
        attachment: c.attachments?.[0]
          ? {
              id: c.attachments[0].id,
              originalName: c.attachments[0].originalName,
              mimeType: c.attachments[0].mimeType,
              sizeBytes: c.attachments[0].sizeBytes,
              uploadedByName: c.attachments[0].uploadedBy?.fullName || "You",
              createdAt: c.attachments[0].createdAt,
            }
          : null,
      };
      setCandidates((prev) => [newRow, ...prev]);

      setForm((prev) => ({
        ...prev,
        fullName: "",
        mobile: "",
        alternateMobile: "",
        email: "",
        gender: "",
        age: "",
        address: "",
        qualification: "",
        department: "",
        experienceYears: "0",
        referringEmployeeCode: "",
        referringEmployeeName: "",
        joinedDate: "",
        finalStatus: "",
        remarks: "",
      }));
      try {
        window.localStorage.removeItem(ENTRY_DRAFT_KEY);
      } catch {
        // ignore
      }
      handleSelectNewCv(null);
      setDupCheck(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      router.refresh();
    } catch {
      toast.error("Network error while saving candidate.");
    } finally {
      setSubmittingEntry(false);
    }
  }

  async function handleRowCvUpload(candidateId: string, file: File | null) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("CV file exceeds maximum 5 MB limit.");
      return;
    }
    setUploadingRowId(candidateId);
    try {
      const fd = new FormData();
      fd.append("cv", file);
      const res = await fetch(`/api/candidates/${candidateId}/cv`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to upload CV.");
      } else {
        setCandidates((prev) =>
          prev.map((c) =>
            c.id === candidateId
              ? {
                  ...c,
                  attachment: {
                    id: data.attachment.id,
                    originalName: data.attachment.originalName,
                    mimeType: data.attachment.mimeType,
                    sizeBytes: data.attachment.sizeBytes,
                    uploadedByName: data.attachment.uploadedBy?.fullName || "You",
                    createdAt: data.attachment.createdAt,
                  },
                }
              : c
          )
        );
        toast.success(`Attached CV "${data.attachment.originalName}".`);
        router.refresh();
      }
    } catch {
      toast.error("Network error uploading CV.");
    } finally {
      setUploadingRowId(null);
    }
  }

  async function handleStatusChange(candidateId: string, newStatus: string) {
    try {
      const res = await fetch(`/api/candidates/${candidateId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) {
        toast.error("Could not update status.");
        return;
      }
      const data = await res.json();
      setCandidates((prev) =>
        prev.map((c) =>
          c.id === candidateId
            ? {
                ...c,
                status: newStatus,
                lifecycleStage: data.candidate?.lifecycleStage || c.lifecycleStage,
                joinedDate: data.candidate?.joinedDate || c.joinedDate,
              }
            : c
        )
      );
      toast.success(`Updated status to ${CANDIDATE_STATUS_LABELS[newStatus] || newStatus}.`);
      router.refresh();
    } catch {
      toast.error("Network error updating status.");
    }
  }

  async function handleBulkStatusUpdate() {
    if (selectedCandidateIds.length === 0) {
      toast.error("Select at least one candidate to update.");
      return;
    }
    setUpdatingBulkStatus(true);
    try {
      const res = await fetch("/api/candidates/bulk-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidateIds: selectedCandidateIds,
          status: bulkStatusTarget,
          joinedDate: bulkStatusTarget === "JOINED" ? bulkJoinedDate : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Bulk status update failed.");
        return;
      }
      const idSet = new Set(selectedCandidateIds);
      setCandidates((prev) =>
        prev.map((c) =>
          idSet.has(c.id)
            ? {
                ...c,
                status: bulkStatusTarget,
                lifecycleStage: data.lifecycleStage || c.lifecycleStage,
                joinedDate:
                  bulkStatusTarget === "JOINED" && !c.joinedDate ? bulkJoinedDate : c.joinedDate,
              }
            : c
        )
      );
      setSelectedCandidateIds([]);
      toast.success(
        `Updated ${data.updatedCount} candidate(s) to ${
          CANDIDATE_STATUS_LABELS[bulkStatusTarget] || bulkStatusTarget
        }.`
      );
      router.refresh();
    } catch {
      toast.error("Network error updating statuses in bulk.");
    } finally {
      setUpdatingBulkStatus(false);
    }
  }

  function openEditDrawer(c: RecruiterCandidateRow) {
    setEditCvFile(null);
    setEditingEntry(c);
    setEditForm({
      fullName: c.fullName,
      mobile: c.mobile,
      alternateMobile: c.alternateMobile || "",
      email: c.email,
      gender: c.gender || "",
      age: c.age !== null && c.age !== undefined ? String(c.age) : "",
      address: c.address || "",
      qualification: c.qualification || "",
      department: c.department || "",
      clientId: c.clientId,
      jobRequirementId: c.jobRequirementId,
      workLocation: c.workLocation,
      experienceYears: String(c.experienceYears ?? 0),
      sourceType: c.sourceType,
      sourceDetail: c.sourceDetail || "",
      vendorId: c.vendorId || "",
      interviewDate: c.interviewDate || c.sourcingDate,
      interviewMode: c.interviewMode || "IN_PERSON",
      lifecycleStage: c.lifecycleStage || "SOURCED",
      status: c.status,
      finalStatus: c.finalStatus || "",
      joinedDate: c.joinedDate || "",
      remarks: c.remarks || "",
    });
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingEntry) return;
    setSavingEdit(true);
    try {
      const fd = new FormData();
      fd.append("fullName", editForm.fullName.trim());
      fd.append("mobile", editForm.mobile.trim());
      fd.append("alternateMobile", editForm.alternateMobile.trim());
      fd.append("email", editForm.email.trim());
      fd.append("gender", editForm.gender);
      fd.append("age", editForm.age);
      fd.append("address", editForm.address.trim());
      fd.append("qualification", editForm.qualification.trim());
      fd.append("department", editForm.department.trim());
      fd.append("clientId", editForm.clientId);
      fd.append("jobRequirementId", editForm.jobRequirementId);
      fd.append("workLocation", editForm.workLocation.trim());
      fd.append("experienceYears", editForm.experienceYears || "0");
      fd.append("sourceType", editForm.sourceType);
      fd.append("sourceDetail", editForm.sourceDetail);
      fd.append("vendorId", editForm.sourceType === "VENDOR" ? editForm.vendorId : "");
      fd.append("interviewDate", editForm.interviewDate);
      fd.append("interviewMode", editForm.interviewMode);
      fd.append("lifecycleStage", editForm.lifecycleStage);
      fd.append("status", editForm.status);
      fd.append("finalStatus", editForm.finalStatus);
      fd.append("joinedDate", editForm.joinedDate);
      fd.append("remarks", editForm.remarks.trim());
      if (editCvFile) fd.append("cv", editCvFile);

      const res = await fetch(`/api/candidates/${editingEntry.id}`, {
        method: "PATCH",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not update entry.");
        setSavingEdit(false);
        return;
      }

      const c = data.candidate;
      const updatedRow: RecruiterCandidateRow = {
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
        experienceYears: c.experienceYears ?? 0,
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
        remarks: c.remarks || "",
        interviewDate: c.interviews?.[0]?.interviewAt
          ? String(c.interviews[0].interviewAt).slice(0, 10)
          : c.sourcingDate,
        interviewMode: c.interviews?.[0]?.mode || "IN_PERSON",
        interviewStatus: c.interviews?.[0]?.status || "SCHEDULED",
        attachment: c.attachments?.[0]
          ? {
              id: c.attachments[0].id,
              originalName: c.attachments[0].originalName,
              mimeType: c.attachments[0].mimeType,
              sizeBytes: c.attachments[0].sizeBytes,
              uploadedByName: c.attachments[0].uploadedBy?.fullName || "You",
              createdAt: c.attachments[0].createdAt,
            }
          : null,
      };
      setCandidates((prev) => prev.map((item) => (item.id === updatedRow.id ? updatedRow : item)));
      toast.success(`Updated entry for ${updatedRow.fullName}.`);
      setEditingEntry(null);
      setEditCvFile(null);
      router.refresh();
    } catch {
      toast.error("Network error while updating entry.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteCandidate() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/candidates/${deleteTarget.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to delete candidate entry.");
      } else {
        setCandidates((prev) => prev.filter((c) => c.id !== deleteTarget.id));
        toast.success(`Deleted entry for ${deleteTarget.fullName}.`);
        setDeleteTarget(null);
        router.refresh();
      }
    } catch {
      toast.error("Network error while deleting entry.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleSubmitDailyReport() {
    setSubmittingReport(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportDate: today, remarks: reportRemarks }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to submit daily report.");
      } else {
        if (data.mode === "DRAFT") {
          toast.success(
            "Saved to today's draft — your final cumulative report will be sent automatically to your Manager at end of day."
          );
        } else {
          const cutoffTag = data.cutoff?.cutoffStatus === "LATE" ? " (Late Submission)" : " (On Time)";
          toast.success(`Submitted Daily Report${cutoffTag}.`);
        }
        setReportRemarks("");
        try {
          window.localStorage.removeItem(REPORT_REMARKS_DRAFT_KEY);
        } catch {
          // ignore
        }
        router.refresh();
      }
    } catch {
      toast.error("Network error submitting report.");
    } finally {
      setSubmittingReport(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Incentive Unlocked Banner — Hide & View Toggle */}
      {mode !== "pipeline" && incentiveStatus?.unlocked && showIncentiveBanner && (
        <Card className="overflow-hidden border-[#FFCB05] bg-gradient-to-r from-[#102840] to-[#173a5e] text-white p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FFCB05] text-[#102840] flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#FFCB05]">
                  CLIENT REQUIREMENT FULFILLED &middot; INCENTIVE UNLOCKED
                </div>
                <h3 className="text-base font-extrabold mt-0.5">
                  {incentiveStatus.presetName} — {incentiveStatus.currency}{" "}
                  {incentiveStatus.earnedAmount.toLocaleString("en-IN")}
                </h3>
                <p className="text-xs text-slate-200 mt-0.5">
                  Cumulative Joined:{" "}
                  <strong>
                    {incentiveStatus.cumulativeJoined ?? 0} / {incentiveStatus.overallRequirement ?? 0}
                  </strong>
                  {incentiveStatus.extraAboveTarget > 0
                    ? ` (+${incentiveStatus.extraAboveTarget} above requirement)`
                    : " — overall client requirement fulfilled"}
                  ! {incentiveStatus.description}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="px-3.5 py-1.5 rounded-full bg-[#FFCB05] text-[#102840] text-xs font-extrabold">
                Earned: ₹{incentiveStatus.earnedAmount.toLocaleString("en-IN")}
              </span>
              <button
                type="button"
                onClick={() => setShowIncentiveBanner(false)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer"
                title="Hide incentive popup"
              >
                <EyeOff className="w-3.5 h-3.5" />
                Hide
              </button>
            </div>
          </div>
        </Card>
      )}

      {/* Top Header + Filter + KPI Cards + Target Card (Overview) */}
      {mode !== "pipeline" && (
        <>
          <Card className="overflow-visible">
            <div className="bg-[#102840] rounded-2xl px-5 py-3.5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <HeaderProfileAvatar />
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#FFCB05]">
                    RECRUITER WORKSPACE &middot; {managerName}
                  </div>
                  <h1 className="text-lg sm:text-xl font-extrabold mt-0.5">Dashboard</h1>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {incentiveStatus?.unlocked && !showIncentiveBanner && (
                  <button
                    type="button"
                    onClick={() => setShowIncentiveBanner(true)}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[#FFCB05]/20 border border-[#FFCB05] text-[#FFCB05] text-xs font-bold hover:bg-[#FFCB05]/30 transition cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    View Incentive (₹{incentiveStatus.earnedAmount.toLocaleString("en-IN")})
                  </button>
                )}

                {(() => {
                  const p = weeklyTargetInfo?.activePreset || "today";
                  if (p === "today") return null;
                  const labelMap: Record<string, string> = {
                    today: "Today",
                    yesterday: "Yesterday",
                    this_week: "This Week",
                    last_week: "Last Week",
                    this_month: "This Month",
                    last_month: "Last Month",
                    q1: "Q1 (Jan–Mar)",
                    q2: "Q2 (Apr–Jun)",
                    q3: "Q3 (Jul–Sep)",
                    q4: "Q4 (Oct–Dec)",
                    this_year: "This Year",
                    last_year: "Last Year",
                    all_time: "All Time",
                    custom: "Custom Range",
                  };
                  return (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 text-[#FFCB05]">
                      <span>Period: {labelMap[p] || p}</span>
                      <button
                        type="button"
                        onClick={() => router.push("/recruiter")}
                        className="hover:text-rose-300 cursor-pointer"
                        title="Remove filter"
                        aria-label="Remove period filter"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  );
                })()}

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftPreset(weeklyTargetInfo?.activePreset || "today");
                      setDateFilterOpen((v) => !v);
                    }}
                    className={`inline-flex items-center gap-2 h-9 px-3.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      dateFilterOpen || (weeklyTargetInfo?.activePreset && weeklyTargetInfo.activePreset !== "today")
                        ? "bg-[#FFCB05] text-[#102840] border-[#FFCB05]"
                        : "bg-white/10 text-white border-white/20 hover:bg-white/20"
                    }`}
                  >
                    <Filter className="w-3.5 h-3.5" />
                    <span>Filter</span>
                    {weeklyTargetInfo?.activePreset && weeklyTargetInfo.activePreset !== "today" && (
                      <span className="px-1.5 py-0.2 rounded-full bg-[#102840] text-[#FFCB05] text-[10px] font-extrabold">
                        1
                      </span>
                    )}
                  </button>

                  {dateFilterOpen && (
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-border bg-card text-foreground shadow-2xl p-4 z-40 space-y-3">
                      <div className="flex items-center justify-between pb-2 border-b border-border">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-foreground">
                          Filter Period &amp; Date Range
                        </span>
                        <button
                          type="button"
                          onClick={() => setDateFilterOpen(false)}
                          className="text-muted-foreground hover:text-foreground"
                          aria-label="Close filter dropdown"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="space-y-2.5">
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
                            <option value="all_time">All Time</option>
                            <option value="custom">Custom Range</option>
                          </Select>
                        </FormField>

                        {draftPreset === "custom" && (
                          <div className="grid grid-cols-2 gap-2">
                            <FormField label="Start Date">
                              <Input
                                type="date"
                                value={filterStartDate}
                                onChange={(e) => setFilterStartDate(e.target.value)}
                                className="h-9 text-xs"
                              />
                            </FormField>
                            <FormField label="End Date">
                              <Input
                                type="date"
                                value={filterEndDate}
                                onChange={(e) => setFilterEndDate(e.target.value)}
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
                            setDraftPreset("today");
                            setFilterStartDate("");
                            setFilterEndDate("");
                            setDateFilterOpen(false);
                            router.push("/recruiter");
                          }}
                        >
                          Clear Filter
                        </Button>
                        <Button
                          type="button"
                          variant="gold"
                          size="sm"
                          onClick={() => {
                            setDateFilterOpen(false);
                            if (draftPreset === "custom") {
                              router.push(
                                `/recruiter?start_date=${filterStartDate}&end_date=${filterEndDate}&preset=custom`
                              );
                            } else {
                              router.push(`/recruiter?preset=${draftPreset}`);
                            }
                          }}
                        >
                          Apply
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                <Button
                  type="button"
                  variant="gold"
                  size="sm"
                  onClick={() => router.push("/recruiter/target-monitor")}
                >
                  <Target className="w-3.5 h-3.5" />
                  Target Monitor
                </Button>
              </div>
            </div>
          </Card>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <KpiCard
              label="Assigned Clients"
              value={todayStats.assignedClientsCount ?? clients.length}
              subtext="Allocated accounts"
              icon={<Building2 className="w-5 h-5" />}
              tone="navy"
              onClick={() =>
                setDrilldown({
                  title: "Assigned Clients",
                  value: todayStats.assignedClientsCount ?? clients.length,
                  subtitle: "Active client accounts allocated to you",
                  formula: "Count of active ClientTeamMemberAssignment accounts mapped to your recruiter profile.",
                  columns: [
                    { key: "name", label: "Client Name" },
                    { key: "location", label: "Location" },
                    { key: "openReqs", label: "Open Reqs", align: "right" },
                    { key: "joined", label: "Joined", align: "right" },
                  ],
                  rows: clientFulfilment.map((cl) => ({
                    name: cl.name,
                    location: clients.find((x) => x.id === cl.id)?.location || "—",
                    openReqs: cl.openReqsCount,
                    joined: `${cl.joined}/${cl.openings}`,
                  })),
                  actionLabel: "Open Client Hub",
                  onAction: () => router.push("/clients"),
                })
              }
            />
            <KpiCard
              label="Open Requisitions"
              value={todayStats.openReqsCount ?? 0}
              subtext={`${todayStats.assignedOpenings ?? 0} openings`}
              icon={<Briefcase className="w-5 h-5" />}
              tone="sky"
              onClick={() => {
                const assignedIds = new Set(clients.map((c) => c.id));
                const openJobs = jobs.filter((j) => assignedIds.has(j.clientId));
                setDrilldown({
                  title: "Open Requisitions",
                  value: todayStats.openReqsCount ?? 0,
                  subtitle: `${todayStats.assignedOpenings ?? 0} total openings across assigned clients`,
                  formula: "Open job mandates belonging to your assigned client accounts.",
                  columns: [
                    { key: "jobCode", label: "Req Code" },
                    { key: "title", label: "Role / Title" },
                    { key: "client", label: "Client" },
                    { key: "openings", label: "Openings", align: "right" },
                  ],
                  rows: openJobs.map((j) => ({
                    jobCode: j.jobCode,
                    title: j.title,
                    client: clients.find((c) => c.id === j.clientId)?.name || "—",
                    openings: j.openings ?? "—",
                  })),
                  actionLabel: "View Requisitions",
                  onAction: () => router.push("/clients"),
                });
              }}
            />
            <KpiCard
              label="Scheduled Interviews"
              value={todayStats.scheduledInterviewsCount ?? 0}
              subtext="Upcoming interviews"
              icon={<CalendarDays className="w-5 h-5" />}
              tone="amber"
              onClick={() => {
                const ivCands = candidates.filter((c) =>
                  c.interviews?.some((i) => i.status === "SCHEDULED")
                );
                setDrilldown({
                  title: "Scheduled Interviews",
                  value: todayStats.scheduledInterviewsCount ?? 0,
                  subtitle: "Candidates with upcoming scheduled interviews",
                  formula: "Count of SCHEDULED interviews across candidates in the active timeline.",
                  columns: [
                    { key: "name", label: "Candidate" },
                    { key: "client", label: "Client" },
                    { key: "status", label: "Status" },
                  ],
                  rows: ivCands.map((c) => ({
                    name: `${c.fullName} (${c.candidateCode})`,
                    client: c.clientName,
                    status: c.status,
                  })),
                  actionLabel: "View in My Pipeline",
                  onAction: () => router.push("/recruiter/candidates?stage=INTERVIEWED"),
                });
              }}
            />
            <KpiCard
              label="Quota Gap"
              value={Math.max(
                0,
                (weeklyTargetInfo?.weeklyTarget ?? dailyTarget) -
                  (weeklyTargetInfo?.weeklySourced ?? 0)
              )}
              subtext="Target − Joined"
              icon={<Target className="w-5 h-5" />}
              tone="gold"
              onClick={() =>
                setDrilldown({
                  title: "Quota Gap",
                  value: Math.max(
                    0,
                    (weeklyTargetInfo?.weeklyTarget ?? dailyTarget) -
                      (weeklyTargetInfo?.weeklySourced ?? 0)
                  ),
                  subtitle: `Active Period: ${weeklyTargetInfo?.activePreset || "today"}`,
                  formula: `Assigned Target (${weeklyTargetInfo?.weeklyTarget ?? dailyTarget}) − Achieved Joined (${weeklyTargetInfo?.weeklySourced ?? 0}).`,
                  actionLabel: "Open Target Monitor",
                  onAction: () => router.push("/recruiter/target-monitor"),
                })
              }
            />
            <KpiCard
              label="Absconded"
              value={
                todayStats.abscondedTotal ??
                candidates.filter((c) => c.status === "ABSCONDED").length
              }
              subtext="Need backfill"
              icon={<AlertTriangle className="w-5 h-5" />}
              tone="amber"
              onClick={() => {
                const absCands = candidates.filter((c) => c.status === "ABSCONDED");
                setDrilldown({
                  title: "Absconded Candidates",
                  value: todayStats.abscondedTotal ?? absCands.length,
                  subtitle: "Profiles marked ABSCONDED requiring backfill",
                  formula: "Count of candidates with status ABSCONDED in the active period. Post-joining absconds automatically reduce Joined target achievement by 1.",
                  columns: [
                    { key: "name", label: "Candidate" },
                    { key: "client", label: "Client" },
                    { key: "sourcingDate", label: "Date" },
                  ],
                  rows: absCands.map((c) => ({
                    name: `${c.fullName} (${c.candidateCode})`,
                    client: c.clientName,
                    sourcingDate: c.sourcingDate,
                  })),
                  actionLabel: "View in My Pipeline",
                  onAction: () => router.push("/recruiter/candidates"),
                });
              }}
            />
            <KpiCard
              label="Pending Billing"
              value={todayStats.pendingBillingCount ?? 0}
              subtext="Joined − Billed"
              icon={<Receipt className="w-5 h-5" />}
              tone="emerald"
              onClick={() => {
                const pendCands = candidates.filter(
                  (c) => c.status === "JOINED" && !c.billedAt
                );
                setDrilldown({
                  title: "Pending Billing",
                  value: todayStats.pendingBillingCount ?? 0,
                  subtitle: "Joined candidates awaiting client invoice/billing",
                  formula: "Joined candidates (JOINED) minus Billed candidates (BILLED).",
                  columns: [
                    { key: "name", label: "Candidate" },
                    { key: "client", label: "Client" },
                    { key: "doj", label: "DOJ" },
                  ],
                  rows: pendCands.map((c) => ({
                    name: `${c.fullName} (${c.candidateCode})`,
                    client: c.clientName,
                    doj: c.joinedDate || "—",
                  })),
                  actionLabel: "View Joined Candidates",
                  onAction: () => router.push("/recruiter/candidates?stage=JOINED"),
                });
              }}
            />
          </div>

          <TargetSummaryCard
            title="Target"
            assignedTarget={weeklyTargetInfo?.weeklyTarget ?? 0}
            achieved={weeklyTargetInfo?.weeklySourced ?? 0}
            stages={{
              sourced: lifecycleStages.find((s) => s.key === "SOURCED")?.count ?? todayStats.sourcedToday,
              submitted:
                lifecycleStages.find((s) => s.key === "TO_BE_INTERVIEWED")?.count ??
                todayStats.submittedTotal ??
                candidates.filter((c) => c.status === "SUBMITTED").length,
              interviewed: lifecycleStages.find((s) => s.key === "INTERVIEWED")?.count ?? 0,
              selected: lifecycleStages.find((s) => s.key === "TO_BE_JOINED")?.count ?? todayStats.selectedTotal,
              offered: todayStats.offeredTotal ?? candidates.filter((c) => c.status === "OFFERED").length,
              joined: lifecycleStages.find((s) => s.key === "JOINED")?.count ?? todayStats.joinedTotal,
              billed: lifecycleStages.find((s) => s.key === "BILLED")?.count ?? 0,
            }}
            onStageClick={(stageKey) => {
              const p = weeklyTargetInfo?.activePreset || "today";
              const filterQs =
                p === "custom" && filterStartDate && filterEndDate
                  ? `&preset=custom&start_date=${filterStartDate}&end_date=${filterEndDate}`
                  : p !== "today"
                    ? `&preset=${p}`
                    : "";
              router.push(`/recruiter/candidates?stage=${stageKey}${filterQs}`);
            }}
          />

          {/* Client Mandate Fulfilment (Assigned Clients) */}
          <Card className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-[#102840] dark:text-[#FFCB05]" />
                  Client Mandate Fulfilment
                </h3>
                <p className="text-xs text-muted-foreground">
                  Your assigned client openings vs. confirmed joinings
                </p>
              </div>
              <span className="text-xs font-semibold text-muted-foreground">
                {clientFulfilment.length} Assigned {clientFulfilment.length === 1 ? "Client" : "Clients"}
              </span>
            </div>

            {clientFulfilment.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                No clients assigned yet.
              </p>
            ) : (
              (() => {
                const visibleClients = clientFulfilment.slice((clientPage - 1) * 8, clientPage * 8);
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
                      totalItems={clientFulfilment.length}
                      onPageChange={setClientPage}
                      className="mt-3 rounded-xl border border-border/60"
                    />
                  </>
                );
              })()
            )}
          </Card>
        </>
      )}

      {/* Add Candidate — Hover-to-Open Collapsible Entry Card (Pipeline Mode) */}
      {mode !== "overview" && (() => {
        const hasActiveEntryDraft = Boolean(
          form.fullName.trim() ||
            form.mobile.trim() ||
            form.email.trim() ||
            cvFile ||
            cvQuickUploadOpen ||
            submittingEntry
        );
        const isEntryExpanded = entryHovered || entryFocused || hasActiveEntryDraft;
        const activeTableFilterCount = [
          tableClientFilter,
          tableStatusFilter,
          tableDateFrom || tableDateTo ? "date" : "",
          tableSort !== "date_desc" ? "sort" : "",
        ].filter(Boolean).length;
        void activeTableFilterCount;
        return (
          <Card
            className="overflow-hidden"
            onMouseEnter={() => {
              if (entryCloseTimerRef.current) clearTimeout(entryCloseTimerRef.current);
              setEntryHovered(true);
            }}
            onMouseLeave={() => {
              if (entryCloseTimerRef.current) clearTimeout(entryCloseTimerRef.current);
              entryCloseTimerRef.current = setTimeout(() => {
                setEntryHovered(false);
              }, 260);
            }}
            onFocusCapture={() => setEntryFocused(true)}
            onBlurCapture={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setEntryFocused(false);
              }
            }}
          >
            <div className="bg-[#102840] px-5 py-3.5 text-white flex flex-col md:flex-row md:items-center justify-between gap-3 cursor-pointer">
              <div className="flex items-center gap-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#FFCB05]">
                    TALENT INTAKE
                  </div>
                  <h2 className="text-base sm:text-lg font-extrabold mt-0.5 flex items-center gap-2">
                    Profile &amp; Import
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-semibold text-slate-200">
                      <ChevronDown
                        className={`w-3 h-3 text-[#FFCB05] transition-transform duration-700 ease-in-out ${
                          isEntryExpanded ? "rotate-180" : "rotate-0"
                        }`}
                      />
                      {isEntryExpanded ? "Expanded" : "Hover to expand"}
                    </span>
                  </h2>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {todayReport && <StatusBadge status={todayReport.status} />}
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className={
                    !cvQuickUploadOpen
                      ? "bg-[#FFCB05] text-[#102840] border-[#FFCB05] font-bold"
                      : "bg-white/10 text-white border-white/20 hover:bg-white/20"
                  }
                  onClick={() => {
                    setCvQuickUploadOpen(false);
                    setEntryHovered(true);
                  }}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  Profile Entry
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="bg-white/10 text-white border-white/20 hover:bg-white/20 hover:border-[#FFCB05]"
                  onClick={() => setBulkOpen(true)}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#FFCB05]" />
                  Excel Import
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className={
                    cvQuickUploadOpen
                      ? "bg-[#FFCB05] text-[#102840] border-[#FFCB05] font-bold"
                      : "bg-white/10 text-white border-white/20 hover:bg-white/20 hover:border-[#FFCB05]"
                  }
                  onClick={() => {
                    setCvQuickUploadOpen((v) => !v);
                    setEntryHovered(true);
                  }}
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  CV Upload
                </Button>
              </div>
            </div>

            <div
              className={`grid transition-[grid-template-rows,opacity] duration-700 ease-in-out ${
                isEntryExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
              }`}
            >
              <div className="overflow-hidden">
        {cvQuickUploadOpen && (
          <div className="px-5 py-4 bg-amber-50/70 dark:bg-amber-950/20 border-b border-border flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-foreground">
                CV Upload &amp; Deterministic Auto-Fill (PDF / DOCX / TXT)
              </div>
              <p className="text-[11px] text-muted-foreground">
                Upload a resume to auto-populate Candidate Name, Mobile, Email, Qualification, and Experience below for review before saving.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#102840] text-white text-xs font-semibold cursor-pointer hover:bg-[#102840]/90">
                <FileCheck2 className="w-3.5 h-3.5 text-[#FFCB05]" />
                <span>{parsingCv ? "Parsing CV..." : cvFile ? cvFile.name : "Choose CV File"}</span>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt"
                  className="hidden"
                  onChange={(e) => handleSelectNewCv(e.target.files?.[0] || null)}
                />
              </label>
              {(cvFile || hasActiveEntryDraft) && (
                <button
                  type="button"
                  onClick={handleRemoveCv}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300 text-xs font-semibold cursor-pointer transition"
                  title="Remove CV and unfill all form fields"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Remove CV</span>
                </button>
              )}
            </div>
          </div>
        )}

        {clients.length === 0 && otherClients.length === 0 ? (
          <div className="p-6 text-center space-y-1.5">
            <div className="text-sm font-bold text-foreground">No Clients Assigned Yet</div>
            <p className="text-xs text-muted-foreground">
              You can only source candidates for assigned clients. Please request client allocation from your operations team.
            </p>
          </div>
        ) : (
          <form onSubmit={handleAddEntry} className="p-4 sm:p-5 space-y-4">
            {/* Section 1: Core Candidate Fields */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  1. Core Candidate Details
                </div>
                <button
                  type="button"
                  onClick={() => setShowAdditionalDetails((v) => !v)}
                  className="text-xs font-semibold text-[#102840] dark:text-[#FFCB05] hover:underline"
                >
                  {showAdditionalDetails ? "Hide Additional Details ▲" : "Show Additional Details (Gender, Age, Address) ▼"}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <FormField label="Candidate Name" required>
                  <Input
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="e.g. Karthikeyan S"
                    required
                  />
                </FormField>
                <FormField label="Mobile Number" required>
                  <div className="relative">
                    <Input
                      value={form.mobile}
                      onChange={(e) => {
                        const v = e.target.value;
                        setForm({ ...form, mobile: v });
                        if (dupCheck) setDupCheck(null);
                      }}
                      onBlur={() => handleCheckDuplicate(form.mobile, form.email)}
                      placeholder="e.g. 9840123456"
                      required
                    />
                    {checkingDup && (
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-muted-foreground">
                        Checking...
                      </span>
                    )}
                  </div>
                </FormField>
                <FormField label="Email">
                  <Input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="candidate@email.com"
                  />
                </FormField>
                <FormField label="Exp (Yrs)">
                  <Input
                    type="number"
                    min={0}
                    max={50}
                    step="0.5"
                    value={form.experienceYears}
                    onChange={(e) => setForm({ ...form, experienceYears: e.target.value })}
                  />
                </FormField>
              </div>

              {showAdditionalDetails && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-muted/40 border border-border">
                  <FormField label="Gender">
                    <Select
                      value={form.gender}
                      onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    >
                      {GENDER_OPTIONS.map((g) => (
                        <option key={g} value={g}>
                          {g || "—"}
                        </option>
                      ))}
                    </Select>
                  </FormField>
                  <FormField label="Age">
                    <Input
                      type="number"
                      min={16}
                      max={80}
                      value={form.age}
                      onChange={(e) => setForm({ ...form, age: e.target.value })}
                      placeholder="22"
                    />
                  </FormField>
                  <FormField label="Address">
                    <Input
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      placeholder="Street, city, district, pincode"
                    />
                  </FormField>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <FormField label="Assigned Client" required={!form.otherClientId}>
                  <Select
                    value={form.clientId}
                    onChange={(e) => {
                      const cid = e.target.value;
                      const c = clients.find((item) => item.id === cid);
                      setForm({
                        ...form,
                        clientId: cid,
                        otherClientId: "",
                        jobRequirementId: "",
                        otherJobRequirementId: "",
                        workLocation: c?.location || form.workLocation,
                      });
                    }}
                    required={!form.otherClientId}
                  >
                    <option value="">Select Assigned Client</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="Job Position">
                  <Select
                    value={form.jobRequirementId}
                    onChange={(e) => setForm({ ...form, jobRequirementId: e.target.value })}
                  >
                    <option value="">Auto-map client role</option>
                    {filteredJobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.jobCode} — {j.title}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField
                  label="Other Client (Cross-Client)"
                  hint={
                    form.otherClientId
                      ? "Submitting profile to non-assigned client"
                      : "Optional: if profile fits another client"
                  }
                >
                  <Select
                    value={form.otherClientId}
                    onChange={(e) => {
                      const ocid = e.target.value;
                      const oc = otherClients.find((item) => item.id === ocid);
                      const fallback = clients.find((item) => item.id === form.clientId);
                      setForm({
                        ...form,
                        otherClientId: ocid,
                        otherJobRequirementId: "",
                        workLocation: oc?.location || fallback?.location || form.workLocation,
                      });
                    }}
                  >
                    <option value="">— Use Assigned Client —</option>
                    {otherClients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="Cross-Client Job Position">
                  <Select
                    value={form.otherJobRequirementId}
                    disabled={!form.otherClientId}
                    onChange={(e) =>
                      setForm({ ...form, otherJobRequirementId: e.target.value })
                    }
                  >
                    <option value="">
                      {form.otherClientId ? "Auto-map cross-client role" : "Select Other Client first"}
                    </option>
                    {otherFilteredJobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.jobCode} — {j.title}
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>
            </div>

            {/* Duplicate Candidate Alert Banner */}
            {dupCheck?.found && dupCheck.match && (
              <div
                className={
                  dupCheck.isActiveLocked
                    ? "rounded-xl border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/40 p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                    : "rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                }
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className={
                      dupCheck.isActiveLocked
                        ? "w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                        : "w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
                    }
                  />
                  <div className="text-xs space-y-0.5">
                    <div className="font-bold text-foreground">
                      {dupCheck.isActiveLocked
                        ? "Active Candidate Lock — Duplicate Assignment Blocked"
                        : "Existing Candidate Found in Centralized Directory"}
                    </div>
                    <p className="text-muted-foreground">
                      <strong>{dupCheck.match.fullName}</strong> ({dupCheck.match.candidateCode}) is
                      currently in stage <strong>{dupCheck.match.lifecycleStageLabel}</strong> for{" "}
                      <strong>{dupCheck.match.clientName}</strong>
                      {dupCheck.match.jobTitle ? ` (${dupCheck.match.jobTitle})` : ""} — owned by{" "}
                      <strong>{dupCheck.match.ownerName}</strong>.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      router.push(`/candidates?q=${encodeURIComponent(dupCheck.match!.mobile)}`)
                    }
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    View in Directory
                  </Button>
                  {dupCheck.isActiveLocked && (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => setReassignDrawerOpen(true)}
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                      Request Reassignment
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* Section 2: Recruitment Source & Optional CV */}
            <div className="space-y-2.5 pt-2 border-t border-border/70">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  2. Sourcing &amp; Optional CV
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20">
                  Initial Stage: Sourced (Auto-assigned)
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <FormField label="Recruitment Source" required>
                  <Select
                    value={form.sourceType}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        sourceType: e.target.value,
                        sourceDetail: "",
                        vendorId: "",
                        referringEmployeeCode: "",
                        referringEmployeeName: "",
                      })
                    }
                    required
                  >
                    {Object.entries(ACTIVE_SOURCE_TYPE_OPTIONS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </FormField>

                {/* Conditional Secondary Dropdown for Social Media */}
                {form.sourceType === "SOCIAL_MEDIA" && (
                  <FormField label="Social Media Platform" required>
                    <Select
                      value={form.sourceDetail}
                      onChange={(e) => setForm({ ...form, sourceDetail: e.target.value })}
                      required
                    >
                      <option value="">Select Platform</option>
                      {SOCIAL_MEDIA_SUB_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </Select>
                  </FormField>
                )}

                {/* Conditional Secondary Dropdown for Referral */}
                {form.sourceType === "REFERRAL" && (
                  <FormField label="Referral Type" required>
                    <Select
                      value={form.sourceDetail}
                      onChange={(e) => setForm({ ...form, sourceDetail: e.target.value })}
                      required
                    >
                      <option value="">Select Referral Type</option>
                      {REFERRAL_SUB_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </Select>
                  </FormField>
                )}

                {/* Conditional Vendor Dropdown */}
                {form.sourceType === "VENDOR" && (
                  <FormField label="Vendor Name" required>
                    <Select
                      value={form.vendorId}
                      onChange={(e) => setForm({ ...form, vendorId: e.target.value })}
                      required
                    >
                      <option value="">Select Vendor</option>
                      {vendors.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}{" "}
                          {v.invoiceableDays ? `(${v.invoiceableDays}d)` : "(Not configured)"}
                        </option>
                      ))}
                    </Select>
                  </FormField>
                )}

                <FormField label="Date of Joining">
                  <Input
                    type="date"
                    value={form.joinedDate}
                    onChange={(e) => setForm({ ...form, joinedDate: e.target.value })}
                  />
                </FormField>
              </div>

              {/* Conditional Internal Referral Employee Lookup Box */}
              {isInternalReferralSelected && (
                <div className="rounded-xl bg-[#FFCB05]/10 border border-[#FFCB05]/40 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-foreground">
                      Internal Referral Details (Referring Employee Validation)
                    </div>
                    <span className="text-[11px] font-semibold text-muted-foreground">
                      Policy: {referralConfig.eligibilityDaysAfterDoj} days after DOJ
                      {referralConfig.paymentAmount > 0
                        ? ` · ${referralConfig.currency} ${referralConfig.paymentAmount}`
                        : ""}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                    <FormField label="Referring Employee Code" required>
                      <div className="flex gap-1.5">
                        <Input
                          value={form.referringEmployeeCode}
                          onChange={(e) =>
                            setForm({ ...form, referringEmployeeCode: e.target.value })
                          }
                          placeholder="e.g. REC-001 or CND-00001"
                          required
                        />
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          loading={lookingUpEmp}
                          onClick={handleLookupEmployee}
                        >
                          <UserSearch className="w-3.5 h-3.5" />
                          Verify
                        </Button>
                      </div>
                    </FormField>
                    <FormField label="Referring Employee Name">
                      <Input
                        value={form.referringEmployeeName}
                        onChange={(e) =>
                          setForm({ ...form, referringEmployeeName: e.target.value })
                        }
                        placeholder="Auto-filled on code lookup"
                      />
                    </FormField>
                    <div className="text-[11px] text-muted-foreground pb-2">
                      Referred candidate ({form.fullName || "enter name above"}) will be tracked for
                      DOJ-based referral payout eligibility and recruiter reminder.
                    </div>
                  </div>
                </div>
              )}

              {/* Optional CV Upload + Remarks + Submit */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2.5 flex-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                    onChange={(e) => handleSelectNewCv(e.target.files?.[0] || null)}
                    className="hidden"
                    id="new-candidate-cv-input"
                  />
                  <label
                    htmlFor="new-candidate-cv-input"
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-muted/60 border border-border hover:border-[#FFCB05] text-xs font-semibold text-foreground cursor-pointer transition"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    {parsingCv
                      ? "Parsing CV & auto-filling..."
                      : cvFile
                        ? `${cvFile.name} (${formatFileSize(cvFile.size)})`
                        : "Attach CV / PDF (Auto-fills Form)"}
                  </label>
                  {cvParseScore && (
                    <span
                      className={`inline-flex items-center gap-1 h-9 px-2.5 rounded-xl text-xs font-bold border ${
                        cvParseScore.grade === "High"
                          ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/30 dark:text-emerald-300"
                          : cvParseScore.grade === "Medium"
                            ? "bg-amber-500/10 text-amber-700 border-amber-500/30 dark:text-amber-300"
                            : "bg-rose-500/10 text-rose-700 border-rose-500/30 dark:text-rose-300"
                      }`}
                      title={
                        cvParseScore.issues.length > 0
                          ? `Review: ${cvParseScore.issues.join(" • ")}`
                          : "All key fields parsed accurately"
                      }
                    >
                      Parse: {cvParseScore.score}% ({cvParseScore.grade})
                    </span>
                  )}
                  {(cvFile || hasActiveEntryDraft) && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleRemoveCv}
                      className="h-9 text-xs border border-rose-300 text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/40"
                      title="Remove CV and unfill all form fields"
                    >
                      <X className="w-3.5 h-3.5 mr-1" />
                      Remove CV
                    </Button>
                  )}
                  <Input
                    value={form.remarks}
                    onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                    placeholder="Optional remarks..."
                    className="h-9 text-xs flex-1 min-w-[200px]"
                  />
                </div>

                <Button
                  type="submit"
                  variant="gold"
                  size="md"
                  loading={submittingEntry}
                  disabled={Boolean(dupCheck?.isActiveLocked)}
                >
                  <Plus className="w-4 h-4" />
                  {dupCheck?.isActiveLocked ? "Duplicate Blocked" : "Add Candidate"}
                </Button>
              </div>
            </div>
          </form>
        )}
              </div>
            </div>
          </Card>
        );
      })()}

      {/* Internal Referrals & Payment Reminders (if any) */}
      {mode !== "pipeline" && referrals.length > 0 && (
        <Card className="overflow-hidden">
          <div className="px-5 py-3 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-[#C99B00] dark:text-[#FFCB05]" />
              <h3 className="text-sm font-bold text-foreground">
                My Internal Referrals &amp; Payout Reminders ({referrals.length})
              </h3>
            </div>
            <span className="text-[11px] text-muted-foreground">
              Eligibility: {referralConfig.eligibilityDaysAfterDoj} days post-DOJ
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#102840] text-white uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-2.5 text-left text-[#FFCB05]">Referring Employee</th>
                  <th className="px-3 py-2.5 text-left">Referred Candidate</th>
                  <th className="px-3 py-2.5 text-left">DOJ</th>
                  <th className="px-3 py-2.5 text-left">Eligible Date</th>
                  <th className="px-3 py-2.5 text-left">Payment Status</th>
                  <th className="px-4 py-2.5 text-left">Eligibility / Reminder</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {referrals.map((ref) => (
                  <tr key={ref.id} className={ref.reminderDue ? "bg-[#FFCB05]/10" : ""}>
                    <td className="px-4 py-2.5 font-semibold">
                      {ref.referringEmployeeCode}
                      {ref.referringEmployeeName ? ` — ${ref.referringEmployeeName}` : ""}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="font-semibold">{ref.referredCandidateName}</span>{" "}
                      <span className="text-muted-foreground tabular-nums">
                        ({ref.referredCandidateMobile})
                      </span>
                    </td>
                    <td className="px-3 py-2.5 tabular-nums">{ref.doj || "Pending"}</td>
                    <td className="px-3 py-2.5 tabular-nums">{ref.eligibleDate || "—"}</td>
                    <td className="px-3 py-2.5">
                      <StatusBadge status={ref.paymentStatus} />
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">{ref.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* My Sourced Candidates Table (Complete Details, No Embedded CV Preview) */}
      {mode !== "overview" && (
      <Card className="overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-foreground">
                My Pipeline
              </h3>
              <p className="text-xs text-muted-foreground">
                Complete candidate profile details, status tracking, and optional CV download
              </p>
            </div>
            <span className="text-xs font-semibold text-muted-foreground tabular-nums">
              Showing latest {latestCandidates.length} of {filteredCandidates.length} entries
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="gold"
              size="sm"
              onClick={() => setReportModalOpen(true)}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Generate Report
            </Button>
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={tableSearch}
                onChange={(e) => {
                  setTableSearch(e.target.value);
                }}
                placeholder="Search name, mobile, email, client, address..."
                className="pl-9 h-9 text-xs"
              />
            </div>
            {(() => {
              const activeCount = [
                tableClientFilter,
                tableStatusFilter,
                tableDateFrom || tableDateTo ? "date" : "",
                tableSort !== "date_desc" ? "sort" : "",
              ].filter(Boolean).length;
              return (
                <Button
                  type="button"
                  variant={showTableFilters || activeCount > 0 ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => setShowTableFilters((v) => !v)}
                >
                  <Filter className="w-3.5 h-3.5" />
                  Filters
                  {activeCount > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-[#FFCB05] text-[#102840] text-[10px] font-extrabold">
                      {activeCount}
                    </span>
                  )}
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-300 ${
                      showTableFilters ? "rotate-180" : "rotate-0"
                    }`}
                  />
                </Button>
              );
            })()}
            {(tableSearch ||
              tableClientFilter ||
              tableStatusFilter ||
              tableDateFrom ||
              tableDateTo ||
              tableSort !== "date_desc") && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setTableSearch("");
                  setDraftTableClient("");
                  setDraftTableStatus("");
                  setDraftTableDateFrom("");
                  setDraftTableDateTo("");
                  setDraftTableSort("date_desc");
                  setTableClientFilter("");
                  setTableStatusFilter("");
                  setTableDateFrom("");
                  setTableDateTo("");
                  setTableSort("date_desc");
                  setSelectedCandidateIds([]);
                }}
              >
                <X className="w-3.5 h-3.5" />
                Clear Filter
              </Button>
            )}
          </div>

          <div
            className={`grid transition-[grid-template-rows,opacity] duration-500 ease-in-out ${
              showTableFilters || selectedCandidateIds.length > 0
                ? "grid-rows-[1fr] opacity-100"
                : "grid-rows-[0fr] opacity-0"
            }`}
          >
            <div className="overflow-hidden">
              <div className="pt-1 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="w-full sm:w-40">
                    <Select
                      value={draftTableClient}
                      onChange={(e) => setDraftTableClient(e.target.value)}
                      className="h-9 text-xs"
                    >
                      <option value="">All Clients</option>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="w-full sm:w-40">
                    <Select
                      value={draftTableStatus}
                      onChange={(e) => setDraftTableStatus(e.target.value)}
                      className="h-9 text-xs"
                    >
                      <option value="">All Statuses</option>
                      {Object.entries(ACTIVE_CANDIDATE_STATUS_OPTIONS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="w-full sm:w-40">
                    <Select
                      value={draftTableSort}
                      onChange={(e) => setDraftTableSort(e.target.value)}
                      className="h-9 text-xs"
                    >
                      <option value="date_desc">Latest Sourced</option>
                      <option value="name_asc">Name (A-Z)</option>
                      <option value="client_asc">Client (A-Z)</option>
                      <option value="doj_desc">DOJ (Newest)</option>
                    </Select>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="date"
                      value={draftTableDateFrom}
                      onChange={(e) => setDraftTableDateFrom(e.target.value)}
                      aria-label="Sourcing date from"
                      title="Sourcing Date From"
                      className="h-9 text-xs w-36"
                    />
                    <span className="text-xs text-muted-foreground">to</span>
                    <Input
                      type="date"
                      value={draftTableDateTo}
                      onChange={(e) => setDraftTableDateTo(e.target.value)}
                      aria-label="Sourcing date to"
                      title="Sourcing Date To"
                      className="h-9 text-xs w-36"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="gold"
                    size="sm"
                    onClick={() => {
                      setTableClientFilter(draftTableClient);
                      setTableStatusFilter(draftTableStatus);
                      setTableDateFrom(draftTableDateFrom);
                      setTableDateTo(draftTableDateTo);
                      setTableSort(draftTableSort);
                      setSelectedCandidateIds([]);
                      setShowTableFilters(false);
                    }}
                  >
                    Apply Filter
                  </Button>
                </div>

                {/* Compact Single-Line Bulk Status Update Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-muted/40 border border-border">
                  <div className="flex items-center gap-2 text-xs">
                    <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={
                          latestCandidates.length > 0 &&
                          latestCandidates.every((c) => selectedCandidateIds.includes(c.id))
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedCandidateIds(latestCandidates.map((c) => c.id));
                          } else {
                            setSelectedCandidateIds([]);
                          }
                        }}
                        className="w-3.5 h-3.5 rounded border-slate-300 text-[#102840]"
                      />
                      <span>Select All Shown ({latestCandidates.length})</span>
                    </label>
                    {selectedCandidateIds.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#102840] text-[#FFCB05] text-[10.5px] font-bold">
                        {selectedCandidateIds.length} Selected
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-muted-foreground whitespace-nowrap">
                      Bulk Update Status:
                    </span>
                    <div className="w-40">
                      <Select
                        value={bulkStatusTarget}
                        onChange={(e) => setBulkStatusTarget(e.target.value)}
                        className="h-8 py-0 text-xs"
                      >
                        {Object.entries(ACTIVE_CANDIDATE_STATUS_OPTIONS).map(([val, label]) => (
                          <option key={val} value={val}>
                            {label}
                          </option>
                        ))}
                      </Select>
                    </div>
                    {bulkStatusTarget === "JOINED" && (
                      <div className="w-36">
                        <Input
                          type="date"
                          value={bulkJoinedDate}
                          onChange={(e) => setBulkJoinedDate(e.target.value)}
                          className="h-8 text-xs"
                          title="Date of Joining"
                        />
                      </div>
                    )}
                    <Button
                      type="button"
                      variant="gold"
                      size="sm"
                      loading={updatingBulkStatus}
                      disabled={selectedCandidateIds.length === 0}
                      onClick={handleBulkStatusUpdate}
                    >
                      Update Selected ({selectedCandidateIds.length})
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#102840] text-white text-[10.5px] uppercase tracking-wider">
              <tr>
                <th className="px-3 py-3 text-center w-10">
                  <input
                    type="checkbox"
                    aria-label="Select all shown"
                    checked={
                      latestCandidates.length > 0 &&
                      latestCandidates.every((c) => selectedCandidateIds.includes(c.id))
                    }
                    onChange={(e) => {
                      const pageIds = latestCandidates.map((c) => c.id);
                      if (e.target.checked) {
                        setSelectedCandidateIds((prev) => Array.from(new Set([...prev, ...pageIds])));
                      } else {
                        setSelectedCandidateIds((prev) => prev.filter((id) => !pageIds.includes(id)));
                      }
                    }}
                    className="w-4 h-4 rounded border-slate-300"
                  />
                </th>
                <th className="px-3.5 py-3 text-left font-bold text-[#FFCB05]">Candidate</th>
                <th className="px-3 py-3 text-left font-bold">Contact &amp; Email</th>
                <th className="px-3 py-3 text-left font-bold">Profile (Exp / G / Age)</th>
                <th className="px-3 py-3 text-left font-bold">Client &amp; Source</th>
                <th className="px-3 py-3 text-left font-bold">Sourced / DOJ</th>
                <th className="px-3 py-3 text-left font-bold">Current Status</th>
                <th className="px-3 py-3 text-left font-bold">CV</th>
                <th className="px-3.5 py-3 text-right font-bold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {latestCandidates.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <EmptyState
                      icon={<FileText className="w-6 h-6" />}
                      title="No sourced candidates match your criteria"
                      description="Add an individual candidate above or use Bulk Upload Excel."
                    />
                  </td>
                </tr>
              ) : (
                latestCandidates.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FFCB05]/10 transition">
                    <td className="px-3 py-2.5 text-center">
                      <input
                        type="checkbox"
                        aria-label={`Select ${c.fullName}`}
                        checked={selectedCandidateIds.includes(c.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedCandidateIds((prev) => Array.from(new Set([...prev, c.id])));
                          } else {
                            setSelectedCandidateIds((prev) => prev.filter((id) => id !== c.id));
                          }
                        }}
                        className="w-4 h-4 rounded border-slate-300 text-[#102840]"
                      />
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <div className="font-bold text-foreground">{c.fullName}</div>
                      <div className="text-[11px] text-muted-foreground tabular-nums">
                        {c.candidateCode}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold tabular-nums">{c.mobile}</div>
                      <div className="text-[11px] text-muted-foreground break-all">
                        {c.email || "—"}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="font-medium">
                        {c.experienceYears} yrs &middot; {c.gender || "—"} &middot;{" "}
                        {c.age ? `${c.age}y` : "—"}
                      </div>
                      {(c.qualification || c.department) && (
                        <div className="text-[10.5px] text-muted-foreground whitespace-normal">
                          {[c.qualification, c.department].filter(Boolean).join(" / ")}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-foreground">{c.clientName}</div>
                      <div className="text-[10.5px] text-muted-foreground">
                        {SOURCE_TYPE_LABELS[c.sourceType] || c.sourceType}
                        {c.sourceDetail ? ` (${c.sourceDetail})` : ""}
                        {c.vendorName ? ` · ${c.vendorName}` : ""}
                      </div>
                      {c.sourceType === "VENDOR" &&
                        (() => {
                          const inv = evaluateVendorInvoiceability({
                            sourceType: c.sourceType,
                            vendorCurrentInvoiceableDays: c.vendorInvoiceableDays,
                            vendorInvoiceableDaysSnapshot: c.vendorInvoiceableDaysSnapshot,
                            joinedDate: c.joinedDate || null,
                            status: c.status,
                          });
                          if (!inv) return null;
                          return (
                            <span
                              className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold"
                              title={inv.summary}
                            >
                              {inv.status === "ELIGIBLE"
                                ? "Invoiceable"
                                : inv.status === "IN_WINDOW"
                                  ? `${inv.daysRemaining}d to bill`
                                  : inv.status === "NOT_CONFIGURED"
                                    ? "Days unset"
                                    : `${inv.invoiceableDays}d`}
                            </span>
                          );
                        })()}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums whitespace-nowrap">
                      <div>{c.sourcingDate}</div>
                      <div className="text-[10.5px] text-emerald-600 dark:text-emerald-400">
                        DOJ: {c.joinedDate || "—"}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <Select
                        value={c.status}
                        onChange={(e) => handleStatusChange(c.id, e.target.value)}
                        className="h-8 py-0 leading-normal text-xs w-40"
                      >
                        {!(c.status in ACTIVE_CANDIDATE_STATUS_OPTIONS) && (
                          <option value={c.status}>
                            {CANDIDATE_STATUS_LABELS[c.status] || c.status}
                          </option>
                        )}
                        {Object.entries(ACTIVE_CANDIDATE_STATUS_OPTIONS).map(([val, label]) => (
                          <option key={val} value={val}>
                            {label}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {c.attachment ? (
                        <a
                          href={`/api/attachments/${c.attachment.id}?download=1`}
                          download={c.attachment.originalName}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-border bg-card hover:border-[#FFCB05] text-[11px] font-semibold text-foreground transition"
                          title={`Download ${c.attachment.originalName}`}
                        >
                          <Download className="w-3 h-3" />
                          Download
                        </a>
                      ) : (
                        <label
                          className="inline-flex items-center gap-1 h-7 px-2 rounded-lg border border-dashed border-border hover:border-[#FFCB05] text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer transition"
                          title="Upload CV (Optional)"
                        >
                          <Upload className="w-3 h-3" />
                          {uploadingRowId === c.id ? "..." : "Attach"}
                          <input
                            type="file"
                            accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                            className="hidden"
                            disabled={uploadingRowId === c.id}
                            onChange={(e) => {
                              handleRowCvUpload(c.id, e.target.files?.[0] || null);
                              e.target.value = "";
                            }}
                          />
                        </label>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openEditDrawer(c)}
                          title="Edit candidate details"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => setDeleteTarget(c)}
                          title="Delete candidate"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={safeCandidatesPage}
          totalItems={filteredCandidates.length}
          onPageChange={setCandidatesPage}
        />
      </Card>
      )}

      {/* Daily Activity Reports (Auto-synced on candidate add/import, Full Records Preview) */}
      {mode !== "pipeline" && (
      <Card className="overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h3 className="text-sm sm:text-base font-bold">Daily Reports</h3>
            <p className="text-xs text-muted-foreground">
              Automatically synced whenever candidates or spreadsheets are added — click Preview to inspect full day records
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#102840] text-white text-[10.5px] uppercase tracking-wider">
              <tr>
                <th className="px-4 py-2.5 text-left font-bold text-[#FFCB05]">Report Date</th>
                <th className="px-3 py-2.5 text-right font-bold">Sourced</th>
                <th className="px-3 py-2.5 text-right font-bold">Interviews</th>
                <th className="px-3 py-2.5 text-right font-bold">Selected</th>
                <th className="px-3 py-2.5 text-right font-bold">Joined</th>
                <th className="px-3 py-2.5 text-left font-bold">Attachments</th>
                <th className="px-4 py-2.5 text-right font-bold">Preview</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-6 text-center text-xs text-muted-foreground">
                    No daily reports recorded for this period.
                  </td>
                </tr>
              ) : (
                latestReports.map((r) => {
                  const dayCandidates = candidates.filter((c) => c.sourcingDate === r.reportDate);
                  const cvCount = dayCandidates.filter((c) => Boolean(c.attachment)).length;
                  const excelCount = (r.bulkFiles || []).length;
                  return (
                    <tr key={r.id} className="hover:bg-[#FFCB05]/10 transition">
                      <td className="px-4 py-2.5 font-semibold tabular-nums whitespace-nowrap">
                        {r.reportDate}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums font-bold">
                        {r.totalSourced}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-sky-600 dark:text-sky-400 font-semibold">
                        {r.interviewsScheduled}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{r.selected}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                        {r.joined}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10.5px] font-semibold text-foreground">
                            <Paperclip className="w-3 h-3 text-[#102840] dark:text-[#FFCB05]" />
                            {cvCount} CV{cvCount === 1 ? "" : "s"}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                            <FileSpreadsheet className="w-3 h-3" />
                            {excelCount} Excel
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setExcelPreview(null);
                            setPreviewReportId(r.id);
                          }}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Preview
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={safeReportsPage}
          totalItems={filteredReports.length}
          onPageChange={setReportsPage}
        />
      </Card>
      )}

      {/* Daily Report & Draft Preview Modal (with CVs & Bulk Excel Copies) */}
      {(() => {
        const activeReport = myReports.find((r) => r.id === previewReportId) || null;
        if (!activeReport) return null;
        const reportCandidates = candidates.filter(
          (c) => c.sourcingDate === activeReport.reportDate
        );
        const reportBulkFiles = activeReport.bulkFiles || [];
        return (
          <Modal
            open={Boolean(activeReport)}
            onClose={() => {
              setPreviewReportId(null);
              setExcelPreview(null);
            }}
            title={`Daily Report Preview — ${activeReport.reportDate}`}
            subtitle={
              activeReport.status === "DRAFT"
                ? "Cumulative daily draft · Auto-submits to your Manager at end of day"
                : "Submitted daily report summary, attached CVs, and bulk upload files"
            }
            maxWidthClass="max-w-3xl"
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StatusBadge status={activeReport.status} />
                  {activeReport.status === "DRAFT" && (
                    <span className="text-xs font-medium text-muted-foreground">
                      Auto-submits at End of Day
                    </span>
                  )}
                </div>
                {activeReport.remarks && (
                  <span className="text-xs text-muted-foreground">
                    Remarks: <strong className="text-foreground">{activeReport.remarks}</strong>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl stanco-light-card border border-border p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Total Sourced
                  </div>
                  <div className="text-xl font-extrabold text-foreground mt-0.5 tabular-nums">
                    {Math.max(activeReport.totalSourced, reportCandidates.length)}
                  </div>
                </div>
                <div className="rounded-xl stanco-light-card border border-border p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Interviews
                  </div>
                  <div className="text-xl font-extrabold text-sky-600 dark:text-sky-400 mt-0.5 tabular-nums">
                    {activeReport.interviewsScheduled}
                  </div>
                </div>
                <div className="rounded-xl stanco-light-card border border-border p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Selected
                  </div>
                  <div className="text-xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-0.5 tabular-nums">
                    {activeReport.selected}
                  </div>
                </div>
                <div className="rounded-xl stanco-light-card border border-border p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Joined
                  </div>
                  <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                    {activeReport.joined}
                  </div>
                </div>
              </div>

              {/* Included Candidates & Attached CVs */}
              <div className="rounded-xl border border-border overflow-hidden">
                <div className="px-4 py-2.5 bg-muted/50 border-b border-border flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5 text-[#102840] dark:text-[#FFCB05]" />
                    Included Candidates &amp; Attached CVs ({reportCandidates.length})
                  </span>
                </div>
                {reportCandidates.length === 0 ? (
                  <div className="px-4 py-4 text-xs text-muted-foreground text-center">
                    No candidates recorded for {activeReport.reportDate}.
                  </div>
                ) : (
                  <div className="divide-y divide-border max-h-60 overflow-y-auto">
                    {reportCandidates.map((c) => (
                      <div
                        key={c.id}
                        className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-bold text-foreground">
                            {c.fullName}{" "}
                            <span className="text-[11px] font-normal text-muted-foreground">
                              ({c.candidateCode})
                            </span>
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {c.clientName} &middot; {CANDIDATE_STATUS_LABELS[c.status] || c.status}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {c.attachment ? (
                            <>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  setPreviewCv({
                                    ...c.attachment!,
                                    candidateName: c.fullName,
                                  })
                                }
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Preview CV
                              </Button>
                              <a
                                href={`/api/attachments/${c.attachment.id}`}
                                download={c.attachment.originalName}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border text-[11px] font-semibold hover:bg-muted transition"
                              >
                                <Download className="w-3.5 h-3.5" />
                                Download
                              </a>
                            </>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">No CV attached</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Bulk Upload Excel Files */}
              <div className="rounded-xl border border-border overflow-hidden">
                <div className="px-4 py-2.5 bg-muted/50 border-b border-border flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    Bulk Upload Excel Files ({reportBulkFiles.length})
                  </span>
                </div>
                {reportBulkFiles.length === 0 ? (
                  <div className="px-4 py-4 text-xs text-muted-foreground text-center">
                    No bulk Excel files uploaded on {activeReport.reportDate}.
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {reportBulkFiles.map((b) => (
                      <div
                        key={b.id}
                        className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-bold text-foreground break-all">{b.fileName}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {b.importedCount} imported of {b.totalRows} rows
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {b.hasStoredFile ? (
                            <>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                loading={loadingExcelPreview}
                                onClick={() => handlePreviewBulkExcel(b.id)}
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Preview Sheet
                              </Button>
                              <a
                                href={`/api/reports/bulk-file/${b.id}`}
                                download={b.fileName}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border text-[11px] font-semibold hover:bg-muted transition"
                              >
                                <Download className="w-3.5 h-3.5" />
                                Download
                              </a>
                            </>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">
                              File copy unavailable
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Inline Excel Sheet Preview */}
              {excelPreview && (
                <div className="rounded-xl border border-border overflow-hidden">
                  <div className="px-4 py-2 bg-[#102840] text-white flex items-center justify-between text-xs">
                    <span className="font-bold">
                      Excel Preview: {excelPreview.fileName} ({excelPreview.totalRows} rows)
                    </span>
                    <button
                      type="button"
                      onClick={() => setExcelPreview(null)}
                      className="text-slate-300 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="overflow-x-auto max-h-52">
                    <table className="w-full text-[11px]">
                      <thead className="bg-muted">
                        <tr>
                          {excelPreview.headers.map((h) => (
                            <th key={h} className="px-2.5 py-1.5 text-left font-bold whitespace-nowrap">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {excelPreview.rows.slice(0, 10).map((row, idx) => (
                          <tr key={idx}>
                            {excelPreview.headers.map((h) => (
                              <td key={h} className="px-2.5 py-1.5 whitespace-normal break-words">
                                {row[h] || "—"}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeReport.managerRemarks && (
                <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 px-4 py-2.5 text-xs">
                  <span className="font-bold text-foreground">Manager Remarks: </span>
                  <span className="text-muted-foreground">{activeReport.managerRemarks}</span>
                </div>
              )}
            </div>
          </Modal>
        );
      })()}

      {/* Inline CV Preview Modal */}
      <CvPreviewModal attachment={previewCv} onClose={() => setPreviewCv(null)} />

      {/* Edit Candidate Drawer */}
      <Drawer
        open={Boolean(editingEntry)}
        onClose={() => {
          setEditingEntry(null);
          setEditCvFile(null);
        }}
        title={`Edit Candidate${editingEntry ? ` — ${editingEntry.candidateCode}` : ""}`}
        subtitle="Update candidate profile, client mapping, lifecycle stage, status, or CV"
      >
        <form onSubmit={handleSaveEdit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Candidate Name" required>
              <Input
                value={editForm.fullName}
                onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Mobile Number" required>
              <Input
                value={editForm.mobile}
                onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })}
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Email">
              <Input
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              />
            </FormField>
            <FormField label="Gender">
              <Select
                value={editForm.gender}
                onChange={(e) => setEditForm({ ...editForm, gender: e.target.value })}
              >
                {GENDER_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g || "—"}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Age">
              <Input
                type="number"
                min={16}
                max={80}
                value={editForm.age}
                onChange={(e) => setEditForm({ ...editForm, age: e.target.value })}
              />
            </FormField>
          </div>

          <FormField label="Address">
            <Input
              value={editForm.address}
              onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Assigned Client" required>
              <Select
                value={editForm.clientId}
                onChange={(e) =>
                  setEditForm({ ...editForm, clientId: e.target.value, jobRequirementId: "" })
                }
                required
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Job Position">
              <Select
                value={editForm.jobRequirementId}
                onChange={(e) => setEditForm({ ...editForm, jobRequirementId: e.target.value })}
              >
                <option value="">Auto-map client role</option>
                {editFilteredJobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.jobCode} — {j.title}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Lifecycle Stage">
              <Select
                value={editForm.lifecycleStage}
                onChange={(e) => setEditForm({ ...editForm, lifecycleStage: e.target.value })}
              >
                {LIFECYCLE_STAGES.map((st) => (
                  <option key={st.key} value={st.key}>
                    {st.label}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Current Status">
              <Select
                value={editForm.status}
                onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
              >
                {!(editForm.status in ACTIVE_CANDIDATE_STATUS_OPTIONS) && (
                  <option value={editForm.status}>
                    {CANDIDATE_STATUS_LABELS[editForm.status] || editForm.status}
                  </option>
                )}
                {Object.entries(ACTIVE_CANDIDATE_STATUS_OPTIONS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Final Status">
              <Select
                value={editForm.finalStatus}
                onChange={(e) => setEditForm({ ...editForm, finalStatus: e.target.value })}
              >
                {FINAL_STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt || "—"}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Date of Joining">
              <Input
                type="date"
                value={editForm.joinedDate}
                onChange={(e) => setEditForm({ ...editForm, joinedDate: e.target.value })}
              />
            </FormField>
            <FormField label="Experience (Years)">
              <Input
                type="number"
                min={0}
                step="0.5"
                value={editForm.experienceYears}
                onChange={(e) => setEditForm({ ...editForm, experienceYears: e.target.value })}
              />
            </FormField>
          </div>

          <FormField label="Remarks">
            <Textarea
              rows={2}
              value={editForm.remarks}
              onChange={(e) => setEditForm({ ...editForm, remarks: e.target.value })}
            />
          </FormField>

          <FormField
            label="Update CV / Resume (Optional)"
            hint={
              editingEntry?.attachment
                ? `Current CV: ${editingEntry.attachment.originalName} (${formatFileSize(editingEntry.attachment.sizeBytes)})`
                : "No CV attached yet."
            }
          >
            <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-border bg-card hover:border-[#FFCB05] text-xs font-semibold cursor-pointer transition">
              <Upload className="w-3.5 h-3.5" />
              {editCvFile ? editCvFile.name : "Choose New CV (Optional)"}
              <input
                type="file"
                accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                className="hidden"
                onChange={(e) => setEditCvFile(e.target.files?.[0] || null)}
              />
            </label>
          </FormField>

          <div className="pt-3 border-t border-border flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setEditingEntry(null);
                setEditCvFile(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="gold" loading={savingEdit}>
              Save Changes
            </Button>
          </div>
        </form>
      </Drawer>

      {/* Bulk Upload Excel Drawer */}
      <BulkSourcedUploadDrawer
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        clients={clients.map((c) => ({ id: c.id, name: c.name }))}
        onImported={() => router.refresh()}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteCandidate}
        title="Delete Candidate Entry?"
        description={`Are you sure you want to permanently remove ${deleteTarget?.fullName || ""} (${deleteTarget?.candidateCode || ""})?`}
        confirmLabel="Delete Entry"
        loading={deleting}
      />

      {/* Reassignment / Manager Exception Drawer */}
      <Drawer
        open={reassignDrawerOpen}
        onClose={() => setReassignDrawerOpen(false)}
        title="Request Candidate Reassignment"
        subtitle="Submit an exception request to your Manager to reassign this active candidate"
      >
        {dupCheck?.match && (
          <form onSubmit={handleSubmitReassignment} className="space-y-4">
            <div className="rounded-xl bg-muted/50 border border-border p-3.5 text-xs space-y-1">
              <div>
                <span className="text-muted-foreground">Candidate:</span>{" "}
                <strong>
                  {dupCheck.match.fullName} ({dupCheck.match.candidateCode})
                </strong>
              </div>
              <div>
                <span className="text-muted-foreground">Current Assignment:</span>{" "}
                <strong>
                  {dupCheck.match.clientName}
                  {dupCheck.match.jobTitle ? ` · ${dupCheck.match.jobTitle}` : ""}
                </strong>
              </div>
              <div>
                <span className="text-muted-foreground">Current Stage &amp; Owner:</span>{" "}
                <strong>
                  {dupCheck.match.lifecycleStageLabel} · {dupCheck.match.ownerName}
                </strong>
              </div>
              <div>
                <span className="text-muted-foreground">Requested Target Client:</span>{" "}
                <strong>
                  {allClients.find((c) => c.id === effectiveClientId)?.name || "Selected Client"}
                </strong>
              </div>
            </div>

            <FormField label="Reason / Business Justification" required>
              <Textarea
                rows={4}
                value={reassignReason}
                onChange={(e) => setReassignReason(e.target.value)}
                placeholder="Explain why this candidate should be reassigned to the selected client/job..."
                required
              />
            </FormField>

            <div className="pt-3 border-t border-border flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setReassignDrawerOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="gold" loading={submittingReassign}>
                <ArrowRightLeft className="w-4 h-4" />
                Submit Request to Manager
              </Button>
            </div>
          </form>
        )}
      </Drawer>

      <ReportBuilderModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        defaultSource="my_sourced_candidates"
        userRole="RECRUITER"
      />
      <StatDrilldownModal data={drilldown} onClose={() => setDrilldown(null)} />
    </div>
  );
}
