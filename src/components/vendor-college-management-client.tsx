"use client";

import { HeaderProfileAvatar } from "./header-profile-avatar";

import { TablePagination } from "./table-pagination";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  GraduationCap,
  History,
  Paperclip,
  Plus,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { AdvancedFilterBar } from "./advanced-filter-bar";
import { ReportBuilderModal } from "./report-builder-modal";
import { applyFilterGroup, type FilterFieldDefinition, type FilterGroup } from "@/lib/filter-engine";

const VENDOR_TYPE_LABELS: Record<string, string> = {
  STAFFING_AGENCY: "Staffing Agency",
  COLLEGE: "College",
  NGO: "NGO",
  FREELANCER: "Freelancer",
  TRAINING_INSTITUTE: "Training Institute",
  OTHER: "Other",
};

interface VendorItem {
  id: string;
  name: string;
  vendorType: string;
  typeDetailsJson: string;
  contactPerson: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  commercialTerms: string;
  invoiceableDays: number | null;
  status: string;
  approvalStatus: string;
  rejectionRemarks: string;
  attachmentOriginalName: string | null;
  attachmentMimeType?: string | null;
  submittedBy: string;
  reviewedBy: string;
  candidatesCount: number;
  createdAt: string;
  approvalHistory: Array<{
    id: string;
    action: string;
    actorName: string;
    remarks: string;
    createdAt: string;
  }>;
}

interface CollegeItem {
  id: string;
  name: string;
  city: string;
  state: string;
  address: string;
  contactPerson: string;
  designation: string;
  primaryPhone: string;
  email: string;
  category: string;
  courses: string;
  notes: string;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
  activities: Array<{
    id: string;
    action: string;
    actorName: string;
    remarks: string;
    createdAt: string;
  }>;
}

interface ImportBatchItem {
  id: string;
  fileName: string;
  totalRows: number;
  importedCount: number;
  skippedCount: number;
  failedCount: number;
  uploadedBy: string;
  createdAt: string;
}

export function VendorCollegeManagementClient({
  userRole,
  initialTab = "vendors",
  vendors,
  colleges,
  importBatches,
}: {
  userRole: string;
  initialTab?: string;
  vendors: VendorItem[];
  colleges: CollegeItem[];
  importBatches: ImportBatchItem[];
}) {
  const router = useRouter();
  const canApprove = ["MANAGER", "BUSINESS_HEAD", "SUPER_ADMIN"].includes(userRole);
  const [tab, setTab] = useState(initialTab);
  const [search, setSearch] = useState("");
  const [vendorsPage, setVendorsPage] = useState(1);
  const [collegesPage, setCollegesPage] = useState(1);
  const [batchesPage, setBatchesPage] = useState(1);
  const [filterGroup, setFilterGroup] = useState<FilterGroup>({ logic: "AND", conditions: [] });
  const [reportOpen, setReportOpen] = useState(false);

  // Timelines & Commercials Detail Modal
  const [vendorTimeline, setVendorTimeline] = useState<VendorItem | null>(null);
  const [collegeTimeline, setCollegeTimeline] = useState<CollegeItem | null>(null);
  const [commercialModalVendor, setCommercialModalVendor] = useState<VendorItem | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState(false);

  // Unified Dynamic Vendor Onboarding Form
  const [vForm, setVForm] = useState({
    name: "",
    vendorType: "STAFFING_AGENCY",
    contactPerson: "",
    phone: "",
    email: "",
    city: "",
    address: "",
    commercialTerms: "",
    invoiceableDays: "30",
    // Type-specific dynamic attributes
    gstPan: "",
    university: "",
    state: "",
    designation: "",
    courses: "",
    accreditation: "",
    registrationNo: "",
    focusArea: "",
    specialization: "",
    categoryNote: "",
  });
  const [vFile, setVFile] = useState<File | null>(null);
  const [savingVendor, setSavingVendor] = useState(false);

  // College Single Entry Form
  const [cForm, setCForm] = useState({
    name: "",
    city: "",
    state: "Tamil Nadu",
    contactPerson: "",
    designation: "Placement Officer",
    primaryPhone: "",
    email: "",
    category: "Engineering",
    courses: "",
    notes: "",
  });
  const [savingCollege, setSavingCollege] = useState(false);

  // Bulk Excel Upload
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [uploadingBulk, setUploadingBulk] = useState(false);

  // Approval remarks
  const [approvalRemarks, setApprovalRemarks] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const pendingVendors = useMemo(
    () =>
      vendors.filter((v) =>
        ["SUBMITTED", "UNDER_REVIEW", "DRAFT"].includes(v.approvalStatus.toUpperCase())
      ),
    [vendors]
  );

  const vendorFields = useMemo<FilterFieldDefinition[]>(() => {
    const uniq = (arr: string[]) =>
      Array.from(new Set(arr.map((s) => s.trim()).filter(Boolean)))
        .sort((a, b) => a.localeCompare(b))
        .map((v) => ({ value: v, label: v }));
    return [
      { key: "name", label: "Vendor Name", type: "dropdown", options: uniq(vendors.map((v) => v.name)) },
      {
        key: "vendorType",
        label: "Vendor Type",
        type: "dropdown",
        options: Object.entries(VENDOR_TYPE_LABELS).map(([value, label]) => ({ value, label })),
      },
      { key: "city", label: "City", type: "dropdown", options: uniq(vendors.map((v) => v.city)) },
      { key: "contactPerson", label: "Contact Person", type: "dropdown", options: uniq(vendors.map((v) => v.contactPerson)) },
      { key: "phone", label: "Phone", type: "text" },
      { key: "email", label: "Email", type: "text" },
      { key: "commercialTerms", label: "Commercials", type: "text" },
      {
        key: "approvalStatus",
        label: "Approval Status",
        type: "dropdown",
        options: [
          { value: "APPROVED", label: "Approved" },
          { value: "SUBMITTED", label: "Submitted" },
          { value: "UNDER_REVIEW", label: "Under Review" },
          { value: "REJECTED", label: "Rejected" },
        ],
      },
      {
        key: "status",
        label: "Status",
        type: "dropdown",
        options: [
          { value: "ACTIVE", label: "Active" },
          { value: "INACTIVE", label: "Inactive" },
        ],
      },
      { key: "createdAt", label: "Created Date", type: "date" },
    ];
  }, [vendors]);

  const collegeFields = useMemo<FilterFieldDefinition[]>(() => {
    const uniq = (arr: string[]) =>
      Array.from(new Set(arr.map((s) => s.trim()).filter(Boolean)))
        .sort((a, b) => a.localeCompare(b))
        .map((v) => ({ value: v, label: v }));
    return [
      { key: "name", label: "College Name", type: "dropdown", options: uniq(colleges.map((c) => c.name)) },
      { key: "city", label: "City", type: "dropdown", options: uniq(colleges.map((c) => c.city)) },
      { key: "state", label: "State", type: "dropdown", options: uniq(colleges.map((c) => c.state)) },
      { key: "category", label: "Category", type: "dropdown", options: uniq(colleges.map((c) => c.category)) },
      { key: "courses", label: "Courses", type: "dropdown", options: uniq(colleges.map((c) => c.courses)) },
      { key: "isActive", label: "Active", type: "boolean" },
    ];
  }, [colleges]);

  const filteredVendors = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = vendors;
    if (q) {
      list = list.filter((v) =>
        [
          v.name,
          VENDOR_TYPE_LABELS[v.vendorType] || v.vendorType,
          v.city,
          v.contactPerson,
          v.phone,
          v.email,
          v.commercialTerms,
          v.approvalStatus,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q)
      );
    }
    return applyFilterGroup(list, filterGroup, {
      name: { type: "text", get: (v) => v.name },
      vendorType: { type: "dropdown", get: (v) => v.vendorType || "STAFFING_AGENCY" },
      city: { type: "text", get: (v) => v.city },
      contactPerson: { type: "text", get: (v) => v.contactPerson },
      phone: { type: "text", get: (v) => v.phone },
      email: { type: "text", get: (v) => v.email },
      commercialTerms: { type: "text", get: (v) => v.commercialTerms },
      approvalStatus: { type: "dropdown", get: (v) => v.approvalStatus },
      status: { type: "dropdown", get: (v) => v.status },
      createdAt: { type: "date", get: (v) => v.createdAt.slice(0, 10) },
    });
  }, [vendors, search, filterGroup]);

  const filteredColleges = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = colleges;
    if (q) {
      list = list.filter((c) =>
        [c.name, c.city, c.state, c.contactPerson, c.courses, c.category]
          .join(" ")
          .toLowerCase()
          .includes(q)
      );
    }
    return applyFilterGroup(list, filterGroup, {
      name: { type: "text", get: (c) => c.name },
      city: { type: "text", get: (c) => c.city },
      state: { type: "text", get: (c) => c.state },
      category: { type: "text", get: (c) => c.category },
      courses: { type: "text", get: (c) => c.courses },
      isActive: { type: "boolean", get: (c) => c.isActive },
    });
  }, [colleges, search, filterGroup]);

  const handleCreateVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vForm.name.trim()) return toast.error("Vendor name is required.");
    setSavingVendor(true);
    try {
      const typeDetails: Record<string, string> = {};
      if (vForm.gstPan.trim()) typeDetails["GST / PAN"] = vForm.gstPan.trim();
      if (vForm.university.trim()) typeDetails["University / Affiliation"] = vForm.university.trim();
      if (vForm.state.trim()) typeDetails["State"] = vForm.state.trim();
      if (vForm.designation.trim()) typeDetails["Designation"] = vForm.designation.trim();
      if (vForm.courses.trim()) typeDetails["Courses / Departments"] = vForm.courses.trim();
      if (vForm.accreditation.trim()) typeDetails["Accreditation / NAAC"] = vForm.accreditation.trim();
      if (vForm.registrationNo.trim()) typeDetails["Registration / 80G / 12A"] = vForm.registrationNo.trim();
      if (vForm.focusArea.trim()) typeDetails["Focus Area / Domain"] = vForm.focusArea.trim();
      if (vForm.specialization.trim()) typeDetails["Specialization"] = vForm.specialization.trim();
      if (vForm.categoryNote.trim()) typeDetails["Category / Notes"] = vForm.categoryNote.trim();

      const fd = new FormData();
      fd.append("name", vForm.name);
      fd.append("vendorType", vForm.vendorType);
      fd.append("typeDetailsJson", JSON.stringify(typeDetails));
      fd.append("contactPerson", vForm.contactPerson);
      fd.append("phone", vForm.phone);
      fd.append("email", vForm.email);
      fd.append("city", vForm.city);
      fd.append("address", vForm.address);
      fd.append("commercialTerms", vForm.commercialTerms);
      fd.append("invoiceableDays", vForm.invoiceableDays);
      if (vFile) fd.append("attachment", vFile);
      const res = await fetch("/api/vendors", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create vendor.");
      toast.success(
        userRole === "RECRUITER"
          ? "Vendor submitted for Manager approval."
          : "Vendor onboarded and approved."
      );
      setVForm({
        name: "",
        vendorType: "STAFFING_AGENCY",
        contactPerson: "",
        phone: "",
        email: "",
        city: "",
        address: "",
        commercialTerms: "",
        invoiceableDays: "30",
        gstPan: "",
        university: "",
        state: "",
        designation: "",
        courses: "",
        accreditation: "",
        registrationNo: "",
        focusArea: "",
        specialization: "",
        categoryNote: "",
      });
      setVFile(null);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save vendor.");
    } finally {
      setSavingVendor(false);
    }
  };

  const handleCreateCollege = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cForm.name.trim() || !cForm.city.trim()) {
      return toast.error("College Name and City are required.");
    }
    setSavingCollege(true);
    try {
      const res = await fetch("/api/directory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recordType: "COLLEGE", ...cForm, isActive: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create college.");
      toast.success("College added to directory.");
      setCForm({
        name: "",
        city: "",
        state: "Tamil Nadu",
        contactPerson: "",
        designation: "Placement Officer",
        primaryPhone: "",
        email: "",
        category: "Engineering",
        courses: "",
        notes: "",
      });
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add college.");
    } finally {
      setSavingCollege(false);
    }
  };

  const handleBulkUpload = async () => {
    if (!bulkFile) return toast.error("Select an .xlsx file first.");
    setUploadingBulk(true);
    try {
      const fd = new FormData();
      fd.append("file", bulkFile);
      fd.append("mode", "commit");
      fd.append("duplicateStrategy", "skip");
      fd.append("syncToVendorMaster", "true");
      const res = await fetch("/api/directory/import", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Bulk upload failed.");
      toast.success(
        `Imported ${data.importedCount ?? 0} row(s), skipped ${data.skippedCount ?? 0}, failed ${data.failedCount ?? 0}.`
      );
      setBulkFile(null);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Bulk import error.");
    } finally {
      setUploadingBulk(false);
    }
  };

  const handleReviewVendor = async (vendorId: string, action: "APPROVE" | "REJECT") => {
    setReviewingId(vendorId);
    try {
      const res = await fetch(`/api/vendors/${vendorId}/approval`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: action.toLowerCase(),
          remarks: approvalRemarks[vendorId] || (action === "APPROVE" ? "Approved." : "Rejected."),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Review action failed.");
      toast.success(`Vendor ${action === "APPROVE" ? "approved" : "rejected"}.`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not review vendor.");
    } finally {
      setReviewingId(null);
    }
  };

  const handleExport = async (format: "xlsx" | "csv") => {
    const source = tab === "colleges" ? "college_directory" : "vendor_directory";
    const res = await fetch("/api/reports/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source, format, search, filters: JSON.stringify(filterGroup) }),
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `stanco_${source}_${new Date().toISOString().slice(0, 10)}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs = [
    { key: "vendors", label: `Vendor Directory (${vendors.length})`, icon: Building2 },
    { key: "onboarding", label: "Vendor Onboarding", icon: Plus },
    ...(canApprove
      ? [{ key: "approval", label: `Vendor Approval (${pendingVendors.length})`, icon: CheckCircle2 }]
      : []),
    { key: "imports", label: `Import History (${importBatches.length})`, icon: History },
  ];

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-gradient-to-r from-[#102840] via-[#133252] to-[#1a3f66] text-white px-5 py-4 shadow-md border border-[#1e4976]/40 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <HeaderProfileAvatar />
          <div>
            <h1 className="text-2xl font-extrabold text-white">Vendor Management</h1>
            <p className="text-xs text-slate-300 mt-0.5">
              Unified Vendors (Agencies, Colleges, NGOs, Freelancers &amp; Institutes), Approvals &amp; Audit Timelines
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setReportOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-[#FFCB05] text-[#102840] hover:bg-amber-300 transition cursor-pointer"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          Generate Report
        </button>
      </div>

      {/* Internal Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setTab(t.key);
                setSearch("");
                setFilterGroup({ logic: "AND", conditions: [] });
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                active
                  ? "bg-stanco-navy text-white"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50"
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? "text-stanco-gold" : ""}`} />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Vendor Directory */}
      {tab === "vendors" && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-4">
          <AdvancedFilterBar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search vendors by name, city, contact, email..."
            fields={vendorFields}
            filterGroup={filterGroup}
            onFilterGroupChange={setFilterGroup}
            onExport={handleExport}
            exportSource="vendor_directory"
          />
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs">
              <thead className="bg-stanco-navy text-white">
                <tr>
                  <th className="px-3 py-2.5 text-left font-bold">Vendor</th>
                  <th className="px-3 py-2.5 text-left font-bold">Vendor Type</th>
                  <th className="px-3 py-2.5 text-left font-bold">Contact</th>
                  <th className="px-3 py-2.5 text-left font-bold">City</th>
                  <th className="px-3 py-2.5 text-left font-bold">Commercials</th>
                  <th className="px-3 py-2.5 text-left font-bold">Approval</th>
                  <th className="px-3 py-2.5 text-left font-bold">Status</th>
                  <th className="px-3 py-2.5 text-center font-bold">Timeline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredVendors.slice((Math.min(vendorsPage, Math.max(1, Math.ceil(filteredVendors.length / 10))) - 1) * 10, Math.min(vendorsPage, Math.max(1, Math.ceil(filteredVendors.length / 10))) * 10).map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2.5">
                      <div className="font-bold text-slate-800 dark:text-slate-100">{v.name}</div>
                      {v.attachmentOriginalName && (
                        <div className="text-[10.5px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <Paperclip className="w-3 h-3" /> {v.attachmentOriginalName}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-[#102840]/10 text-[#102840] dark:bg-[#FFCB05]/15 dark:text-[#FFCB05] whitespace-nowrap">
                        {VENDOR_TYPE_LABELS[v.vendorType] || v.vendorType || "Staffing Agency"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div>{v.contactPerson || "—"}</div>
                      <div className="text-[11px] text-slate-500">{v.phone || v.email}</div>
                    </td>
                    <td className="px-3 py-2.5">{v.city || "—"}</td>
                    <td className="px-3 py-2.5 max-w-[240px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="break-all">
                          {v.commercialTerms || "—"}{" "}
                          {v.invoiceableDays ? `(${v.invoiceableDays}d)` : ""}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewAttachment(false);
                            setCommercialModalVendor(v);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-stanco-navy hover:text-white text-[11px] font-semibold shrink-0 transition-colors cursor-pointer"
                          title="View complete vendor details"
                        >
                          <Eye className="w-3 h-3" />
                          View
                        </button>
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                          v.approvalStatus === "APPROVED"
                            ? "bg-emerald-100 text-emerald-700"
                            : v.approvalStatus === "REJECTED"
                              ? "bg-rose-100 text-rose-700"
                              : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {v.approvalStatus}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                          v.status === "ACTIVE"
                            ? "bg-sky-100 text-sky-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {v.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => setVendorTimeline(v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-stanco-navy hover:text-white font-semibold"
                      >
                        <Clock className="w-3 h-3" />
                        Timeline ({v.approvalHistory.length})
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <TablePagination
              page={vendorsPage}
              totalItems={filteredVendors.length}
              onPageChange={setVendorsPage}
            />
          </div>
        </div>
      )}

      {/* Tab 2: College Directory (Clean directory view — college adding moved to dedicated College Onboarding tab) */}
      {tab === "colleges" && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-4">
          <AdvancedFilterBar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search colleges by name, city, courses, placement officer..."
            fields={collegeFields}
            filterGroup={filterGroup}
            onFilterGroupChange={setFilterGroup}
            onExport={handleExport}
            exportSource="college_directory"
          />
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs">
              <thead className="bg-stanco-navy text-white">
                <tr>
                  <th className="px-3 py-2.5 text-left font-bold">College Name</th>
                  <th className="px-3 py-2.5 text-left font-bold">City / State</th>
                  <th className="px-3 py-2.5 text-left font-bold">Placement Contact</th>
                  <th className="px-3 py-2.5 text-left font-bold">Category / Courses</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredColleges.slice((Math.min(collegesPage, Math.max(1, Math.ceil(filteredColleges.length / 10))) - 1) * 10, Math.min(collegesPage, Math.max(1, Math.ceil(filteredColleges.length / 10))) * 10).map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2.5 font-bold text-slate-800 dark:text-slate-100">
                      {c.name}
                    </td>
                    <td className="px-3 py-2.5">
                      {c.city}
                      {c.state ? `, ${c.state}` : ""}
                    </td>
                    <td className="px-3 py-2.5">
                      <div>{c.contactPerson || "—"}</div>
                      <div className="text-[11px] text-slate-500">{c.primaryPhone || c.email}</div>
                    </td>
                    <td className="px-3 py-2.5 max-w-[240px] whitespace-normal break-words">
                      {c.category} {c.courses ? `· ${c.courses}` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <TablePagination
              page={collegesPage}
              totalItems={filteredColleges.length}
              onPageChange={setCollegesPage}
            />
          </div>
        </div>
      )}

      {/* Tab 3b: Dedicated College Onboarding (Matches Vendor Onboarding layout) */}
      {tab === "college_onboarding" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form
            onSubmit={handleCreateCollege}
            className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4"
          >
            <div>
              <h2 className="text-base font-extrabold text-stanco-navy dark:text-white">
                Single College Onboarding
              </h2>
              <p className="text-xs text-slate-500">
                Register a campus placement cell, polytechnic, ITI, or university partner into the College Directory.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                value={cForm.name}
                onChange={(e) => setCForm({ ...cForm, name: e.target.value })}
                placeholder="College / Institute Name *"
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                required
              />
              <input
                value={cForm.city}
                onChange={(e) => setCForm({ ...cForm, city: e.target.value })}
                placeholder="City / District *"
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                required
              />
              <input
                value={cForm.state}
                onChange={(e) => setCForm({ ...cForm, state: e.target.value })}
                placeholder="State"
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <input
                value={cForm.category}
                onChange={(e) => setCForm({ ...cForm, category: e.target.value })}
                placeholder="Category (Engineering / Arts & Science / Polytechnic / ITI)"
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <input
                value={cForm.contactPerson}
                onChange={(e) => setCForm({ ...cForm, contactPerson: e.target.value })}
                placeholder="Placement Officer / Contact Person"
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <input
                value={cForm.designation}
                onChange={(e) => setCForm({ ...cForm, designation: e.target.value })}
                placeholder="Designation (e.g. Placement Officer)"
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <input
                value={cForm.primaryPhone}
                onChange={(e) => setCForm({ ...cForm, primaryPhone: e.target.value })}
                placeholder="Primary Phone"
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <input
                type="email"
                value={cForm.email}
                onChange={(e) => setCForm({ ...cForm, email: e.target.value })}
                placeholder="Placement Cell Email"
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <input
                value={cForm.courses}
                onChange={(e) => setCForm({ ...cForm, courses: e.target.value })}
                placeholder="Courses / Disciplines (e.g. Mechanical, EEE, B.Com, Diploma)"
                className="sm:col-span-2 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <input
                value={cForm.notes}
                onChange={(e) => setCForm({ ...cForm, notes: e.target.value })}
                placeholder="Additional Notes / Campus Drive Details"
                className="sm:col-span-2 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <button
              type="submit"
              disabled={savingCollege}
              className="px-5 py-2.5 text-xs font-bold rounded-xl bg-stanco-navy text-white hover:bg-stanco-navy/90 disabled:opacity-50"
            >
              {savingCollege ? "Saving..." : "Submit College"}
            </button>
          </form>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <h2 className="text-base font-extrabold text-stanco-navy dark:text-white flex items-center gap-2">
              <Upload className="w-4 h-4 text-stanco-gold" />
              Upload
            </h2>
            <p className="text-xs text-slate-500">
              Upload an <code>.xlsx</code> workbook containing College records to onboard multiple
              campus placement cells in one go.
            </p>
            <input
              type="file"
              accept=".xlsx"
              onChange={(e) => setBulkFile(e.target.files?.[0] || null)}
              className="w-full text-xs"
            />
            <button
              type="button"
              disabled={uploadingBulk || !bulkFile}
              onClick={handleBulkUpload}
              className="w-full py-2.5 text-xs font-bold rounded-xl bg-stanco-gold text-stanco-navy hover:bg-amber-400 disabled:opacity-50"
            >
              {uploadingBulk ? "Importing Workbook..." : "Upload & Import Colleges"}
            </button>
          </div>
        </div>
      )}

      {/* Tab 3: Vendor Onboarding (Single + Bulk Excel for Both Vendors & Colleges) */}
      {tab === "onboarding" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form
            onSubmit={handleCreateVendor}
            className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4"
          >
            <div>
              <h2 className="text-base font-extrabold text-stanco-navy dark:text-white">
                Single Vendor Onboarding
              </h2>
              <p className="text-xs text-slate-500">
                {userRole === "RECRUITER"
                  ? "Vendors submitted by Recruiters are routed to the Manager Approval queue before activation."
                  : "Vendors onboarded by Managers / Admins are activated immediately."}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                  Vendor Type *
                </label>
                <select
                  value={vForm.vendorType}
                  onChange={(e) => setVForm({ ...vForm, vendorType: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {Object.entries(VENDOR_TYPE_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                  {vForm.vendorType === "COLLEGE"
                    ? "Institution / College Name *"
                    : vForm.vendorType === "NGO"
                      ? "NGO / Trust Name *"
                      : vForm.vendorType === "FREELANCER"
                        ? "Freelancer Full Name *"
                        : vForm.vendorType === "TRAINING_INSTITUTE"
                          ? "Training Institute Name *"
                          : "Vendor / Agency Name *"}
                </label>
                <input
                  value={vForm.name}
                  onChange={(e) => setVForm({ ...vForm, name: e.target.value })}
                  placeholder="Enter name *"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  required
                />
              </div>
              <input
                value={vForm.contactPerson}
                onChange={(e) => setVForm({ ...vForm, contactPerson: e.target.value })}
                placeholder={
                  vForm.vendorType === "COLLEGE"
                    ? "Placement Officer Name *"
                    : "Primary Contact Person"
                }
                required={vForm.vendorType === "COLLEGE"}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <input
                value={vForm.phone}
                onChange={(e) => setVForm({ ...vForm, phone: e.target.value })}
                placeholder="Phone Number *"
                required
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <input
                type="email"
                value={vForm.email}
                onChange={(e) => setVForm({ ...vForm, email: e.target.value })}
                placeholder="Email Address"
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <input
                value={vForm.city}
                onChange={(e) => setVForm({ ...vForm, city: e.target.value })}
                placeholder="City / District *"
                required
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <input
                value={vForm.address}
                onChange={(e) => setVForm({ ...vForm, address: e.target.value })}
                placeholder="Address / Location"
                className="sm:col-span-2 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />

              {/* Dynamic Type-Specific Fields */}
              {vForm.vendorType === "STAFFING_AGENCY" && (
                <>
                  <input
                    value={vForm.gstPan}
                    onChange={(e) => setVForm({ ...vForm, gstPan: e.target.value })}
                    placeholder="GST / PAN Number"
                    className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <input
                    type="number"
                    value={vForm.invoiceableDays}
                    onChange={(e) => setVForm({ ...vForm, invoiceableDays: e.target.value })}
                    placeholder="Invoiceable Days (e.g. 30)"
                    className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <input
                    value={vForm.commercialTerms}
                    onChange={(e) => setVForm({ ...vForm, commercialTerms: e.target.value })}
                    placeholder="Commercial Terms / Fee Structure"
                    className="sm:col-span-2 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </>
              )}

              {vForm.vendorType === "COLLEGE" && (
                <>
                  <input
                    value={vForm.university}
                    onChange={(e) => setVForm({ ...vForm, university: e.target.value })}
                    placeholder="University / Affiliation *"
                    required
                    className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <input
                    value={vForm.state}
                    onChange={(e) => setVForm({ ...vForm, state: e.target.value })}
                    placeholder="State"
                    className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <input
                    value={vForm.designation}
                    onChange={(e) => setVForm({ ...vForm, designation: e.target.value })}
                    placeholder="Placement Officer Designation"
                    className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <input
                    value={vForm.accreditation}
                    onChange={(e) => setVForm({ ...vForm, accreditation: e.target.value })}
                    placeholder="Accreditation / NAAC Grade"
                    className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <input
                    value={vForm.courses}
                    onChange={(e) => setVForm({ ...vForm, courses: e.target.value })}
                    placeholder="Courses / Departments (e.g. Mechanical, EEE, B.Com, ITI) *"
                    required
                    className="sm:col-span-2 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </>
              )}

              {vForm.vendorType === "NGO" && (
                <>
                  <input
                    value={vForm.registrationNo}
                    onChange={(e) => setVForm({ ...vForm, registrationNo: e.target.value })}
                    placeholder="Registration / 80G / 12A No. *"
                    required
                    className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <input
                    value={vForm.state}
                    onChange={(e) => setVForm({ ...vForm, state: e.target.value })}
                    placeholder="State"
                    className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <input
                    value={vForm.focusArea}
                    onChange={(e) => setVForm({ ...vForm, focusArea: e.target.value })}
                    placeholder="Focus Area / Skill Domain *"
                    required
                    className="sm:col-span-2 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </>
              )}

              {vForm.vendorType === "FREELANCER" && (
                <>
                  <input
                    value={vForm.gstPan}
                    onChange={(e) => setVForm({ ...vForm, gstPan: e.target.value })}
                    placeholder="PAN / Aadhaar Reference *"
                    required
                    className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <input
                    value={vForm.specialization}
                    onChange={(e) => setVForm({ ...vForm, specialization: e.target.value })}
                    placeholder="Sourcing Specialization *"
                    required
                    className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <input
                    value={vForm.commercialTerms}
                    onChange={(e) => setVForm({ ...vForm, commercialTerms: e.target.value })}
                    placeholder="Payout / Commercial Terms"
                    className="sm:col-span-2 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </>
              )}

              {(vForm.vendorType === "TRAINING_INSTITUTE" || vForm.vendorType === "OTHER") && (
                <>
                  <input
                    value={vForm.focusArea}
                    onChange={(e) => setVForm({ ...vForm, focusArea: e.target.value })}
                    placeholder="Skill Domain / Category *"
                    required
                    className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <input
                    value={vForm.registrationNo}
                    onChange={(e) => setVForm({ ...vForm, registrationNo: e.target.value })}
                    placeholder="Registration / Accreditation Ref"
                    className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <input
                    value={vForm.commercialTerms}
                    onChange={(e) => setVForm({ ...vForm, commercialTerms: e.target.value })}
                    placeholder="Commercial / Partnership Terms"
                    className="sm:col-span-2 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </>
              )}

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                  {vForm.vendorType === "COLLEGE"
                    ? "MOU / Placement Cell Attachment (PDF, PNG, JPG, DOCX)"
                    : vForm.vendorType === "FREELANCER"
                      ? "ID / Agreement Attachment (PDF, PNG, JPG, DOCX)"
                      : "Supporting Document / Agreement Attachment (PDF, PNG, JPG, DOCX)"}
                </label>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.docx"
                  onChange={(e) => setVFile(e.target.files?.[0] || null)}
                  className="text-xs"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingVendor}
              className="px-5 py-2.5 text-xs font-bold rounded-xl bg-stanco-navy text-white hover:bg-stanco-navy/90 disabled:opacity-50"
            >
              {savingVendor ? "Submitting..." : "Submit Vendor"}
            </button>
          </form>

          {/* Bulk Excel Upload for BOTH Vendors & Colleges */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <h2 className="text-base font-extrabold text-stanco-navy dark:text-white flex items-center gap-2">
              <Upload className="w-4 h-4 text-stanco-gold" />
              Upload
            </h2>
            <p className="text-xs text-slate-500">
              Upload an <code>.xlsx</code> workbook with Vendor rows (Staffing Agency, College, NGO, Freelancer, Training Institute, or Other). Recruiters can bulk-upload Vendors as <strong>SUBMITTED</strong> (routed for Manager approval), while Managers and Admins import them as <strong>APPROVED</strong>.
            </p>
            <input
              type="file"
              accept=".xlsx"
              onChange={(e) => setBulkFile(e.target.files?.[0] || null)}
              className="w-full text-xs"
            />
            <button
              type="button"
              disabled={uploadingBulk || !bulkFile}
              onClick={handleBulkUpload}
              className="w-full py-2.5 text-xs font-bold rounded-xl bg-stanco-gold text-stanco-navy hover:bg-amber-400 disabled:opacity-50"
            >
              {uploadingBulk ? "Importing Workbook..." : "Upload & Import Excel"}
            </button>
          </div>
        </div>
      )}

      {/* Tab 4: Vendor Approval Queue (Managers / Business Head / Super Admin) */}
      {tab === "approval" && canApprove && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
          <h2 className="text-base font-extrabold text-stanco-navy dark:text-white">
            Pending Vendor Approvals ({pendingVendors.length})
          </h2>
          {pendingVendors.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              All vendor submissions have been reviewed.
            </p>
          ) : (
            <div className="space-y-3">
              {pendingVendors.map((v) => (
                <div
                  key={v.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-sm text-stanco-navy dark:text-white">
                      {v.name}{" "}
                      <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] bg-amber-100 text-amber-800">
                        {v.approvalStatus}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {v.contactPerson} · {v.phone} · {v.city} · Submitted by {v.submittedBy || "Recruiter"}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={approvalRemarks[v.id] || ""}
                      onChange={(e) =>
                        setApprovalRemarks((prev) => ({ ...prev, [v.id]: e.target.value }))
                      }
                      placeholder="Review remarks..."
                      className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                    <button
                      type="button"
                      disabled={reviewingId === v.id}
                      onClick={() => handleReviewVendor(v.id, "APPROVE")}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={reviewingId === v.id}
                      onClick={() => handleReviewVendor(v.id, "REJECT")}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Import History */}
      {tab === "imports" && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-stanco-navy text-white">
              <tr>
                <th className="px-3 py-2.5 text-left">File Name</th>
                <th className="px-3 py-2.5 text-left">Uploaded By</th>
                <th className="px-3 py-2.5 text-right">Total</th>
                <th className="px-3 py-2.5 text-right">Imported</th>
                <th className="px-3 py-2.5 text-right">Skipped</th>
                <th className="px-3 py-2.5 text-right">Failed</th>
                <th className="px-3 py-2.5 text-left">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {importBatches.slice((Math.min(batchesPage, Math.max(1, Math.ceil(importBatches.length / 10))) - 1) * 10, Math.min(batchesPage, Math.max(1, Math.ceil(importBatches.length / 10))) * 10).map((b) => (
                <tr key={b.id}>
                  <td className="px-3 py-2.5 font-semibold">{b.fileName}</td>
                  <td className="px-3 py-2.5">{b.uploadedBy}</td>
                  <td className="px-3 py-2.5 text-right">{b.totalRows}</td>
                  <td className="px-3 py-2.5 text-right text-emerald-600 font-bold">{b.importedCount}</td>
                  <td className="px-3 py-2.5 text-right text-amber-600">{b.skippedCount}</td>
                  <td className="px-3 py-2.5 text-right text-rose-600">{b.failedCount}</td>
                  <td className="px-3 py-2.5 text-slate-500">
                    {new Date(b.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <TablePagination
            page={batchesPage}
            totalItems={importBatches.length}
            onPageChange={setBatchesPage}
          />
        </div>
      )}

      {/* Vendor Commercial Details Modal */}
      {commercialModalVendor && (() => {
        let parsedTypeDetails: Record<string, string> = {};
        try {
          parsedTypeDetails = JSON.parse(commercialModalVendor.typeDetailsJson || "{}") as Record<string, string>;
        } catch {
          parsedTypeDetails = {};
        }
        const typeEntries = Object.entries(parsedTypeDetails).filter(([, val]) => Boolean(val));
        const attName = (commercialModalVendor.attachmentOriginalName || "").toLowerCase();
        const isImageAtt = /\.(png|jpe?g|webp|gif)$/i.test(attName);
        const isPdfAtt = /\.pdf$/i.test(attName);

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
            onClick={() => setCommercialModalVendor(null)}
          >
            <div
              className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 bg-stanco-navy text-white flex items-center justify-between shrink-0">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold">{commercialModalVendor.name}</h3>
                    <span className="px-2 py-0.5 rounded-full bg-[#FFCB05] text-[#102840] text-[10px] font-extrabold">
                      {VENDOR_TYPE_LABELS[commercialModalVendor.vendorType] ||
                        commercialModalVendor.vendorType ||
                        "Staffing Agency"}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    {commercialModalVendor.city || "Location not specified"} •{" "}
                    {commercialModalVendor.approvalStatus} • {commercialModalVendor.status}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCommercialModalVendor(null)}
                  className="text-slate-300 hover:text-white cursor-pointer"
                  aria-label="Close vendor details"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs overflow-y-auto flex-1">
                {/* General Info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 space-y-1">
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                      Contact Information
                    </div>
                    <div className="font-bold text-slate-800 dark:text-slate-100">
                      {commercialModalVendor.contactPerson || "—"}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300">
                      Phone: {commercialModalVendor.phone || "—"}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300">
                      Email: {commercialModalVendor.email || "—"}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 space-y-1">
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                      Location &amp; Billing
                    </div>
                    <div className="font-bold text-slate-800 dark:text-slate-100">
                      {commercialModalVendor.city || "—"}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300">
                      Address: {commercialModalVendor.address || "—"}
                    </div>
                    <div className="text-[11px] font-bold text-stanco-navy dark:text-stanco-gold">
                      Invoiceable Days:{" "}
                      {commercialModalVendor.invoiceableDays
                        ? `${commercialModalVendor.invoiceableDays} Days`
                        : "Not configured"}
                    </div>
                  </div>
                </div>

                {/* Type-Specific Details */}
                {typeEntries.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                      {VENDOR_TYPE_LABELS[commercialModalVendor.vendorType] || "Vendor"} Specific Details
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {typeEntries.map(([label, val]) => (
                        <div key={label}>
                          <span className="text-slate-500 font-semibold">{label}: </span>
                          <span className="text-slate-800 dark:text-slate-100 font-bold">{val}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Commercials */}
                <div>
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Commercial Terms &amp; Fee Structure
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {commercialModalVendor.commercialTerms?.trim()
                      ? commercialModalVendor.commercialTerms
                      : "No commercial terms recorded for this vendor."}
                  </div>
                </div>

                {/* Attachment with Inline Preview + Download */}
                {commercialModalVendor.attachmentOriginalName && (
                  <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-800/50 p-3 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Paperclip className="w-4 h-4 text-stanco-navy dark:text-stanco-gold shrink-0" />
                        <span className="font-semibold text-slate-700 dark:text-slate-200 break-all">
                          {commercialModalVendor.attachmentOriginalName}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {(isImageAtt || isPdfAtt) && (
                          <button
                            type="button"
                            onClick={() => setPreviewAttachment((v) => !v)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FFCB05] text-[#102840] font-bold hover:brightness-95 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            {previewAttachment ? "Hide Preview" : "Preview"}
                          </button>
                        )}
                        <a
                          href={`/api/vendors/${commercialModalVendor.id}/attachment?download=1`}
                          download={commercialModalVendor.attachmentOriginalName}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stanco-navy text-white font-semibold hover:opacity-90"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </a>
                      </div>
                    </div>

                    {previewAttachment && (
                      <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                        {isImageAtt ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={`/api/vendors/${commercialModalVendor.id}/attachment`}
                            alt={commercialModalVendor.attachmentOriginalName}
                            className="max-h-80 w-full object-contain mx-auto"
                          />
                        ) : isPdfAtt ? (
                          <iframe
                            src={`/api/vendors/${commercialModalVendor.id}/attachment`}
                            title={commercialModalVendor.attachmentOriginalName}
                            className="w-full h-80 border-0"
                          />
                        ) : null}
                      </div>
                    )}
                  </div>
                )}

                {/* Audit Metadata & Approval History */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                    Audit &amp; Approval Metadata
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-500">Submitted By: </span>
                      <strong>{commercialModalVendor.submittedBy || "System"}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Reviewed By: </span>
                      <strong>{commercialModalVendor.reviewedBy || "—"}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Created On: </span>
                      <strong>{new Date(commercialModalVendor.createdAt).toLocaleDateString()}</strong>
                    </div>
                  </div>
                  {commercialModalVendor.rejectionRemarks && (
                    <div className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
                      Rejection Remarks: {commercialModalVendor.rejectionRemarks}
                    </div>
                  )}
                  {commercialModalVendor.approvalHistory.length > 0 && (
                    <div className="pt-1 border-t border-slate-200 dark:border-slate-700 space-y-1">
                      {commercialModalVendor.approvalHistory.slice(0, 5).map((h) => (
                        <div key={h.id} className="text-[11px] text-slate-600 dark:text-slate-300 flex justify-between gap-2">
                          <span>
                            <strong>{h.action}</strong> by {h.actorName}
                            {h.remarks ? ` — ${h.remarks}` : ""}
                          </span>
                          <span className="text-slate-400 shrink-0">
                            {new Date(h.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-700 flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => setCommercialModalVendor(null)}
                  className="px-4 py-1.5 rounded-xl bg-stanco-navy text-white font-bold hover:opacity-90 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Vendor Approval Timeline Modal */}
      {vendorTimeline && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 bg-stanco-navy text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Vendor Approval Timeline — {vendorTimeline.name}</h3>
              <button type="button" onClick={() => setVendorTimeline(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 max-h-96 overflow-y-auto">
              {vendorTimeline.approvalHistory.length === 0 ? (
                <p className="text-xs text-slate-400">No timeline events recorded yet.</p>
              ) : (
                vendorTimeline.approvalHistory.map((h) => (
                  <div
                    key={h.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>{h.action}</span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(h.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-slate-600 dark:text-slate-300 mt-1">
                      By <strong>{h.actorName}</strong> {h.remarks ? `— ${h.remarks}` : ""}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* College Activity Timeline Modal */}
      {collegeTimeline && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 bg-stanco-navy text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">College Activity Timeline — {collegeTimeline.name}</h3>
              <button type="button" onClick={() => setCollegeTimeline(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 max-h-96 overflow-y-auto">
              {collegeTimeline.activities.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Created on {new Date(collegeTimeline.createdAt).toLocaleDateString()} by{" "}
                  {collegeTimeline.createdBy || "System"}.
                </p>
              ) : (
                collegeTimeline.activities.map((a) => (
                  <div
                    key={a.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>{a.action}</span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(a.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-slate-600 dark:text-slate-300 mt-1">
                      By <strong>{a.actorName}</strong> {a.remarks ? `— ${a.remarks}` : ""}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <ReportBuilderModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        defaultSource={tab === "colleges" ? "college_directory" : "vendor_directory"}
        userRole={userRole}
      />
    </div>
  );
}
