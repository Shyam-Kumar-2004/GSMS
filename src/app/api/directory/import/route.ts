import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, requireApiUser } from "@/lib/auth";
import { generateErrorWorkbook, readWorksheetRows } from "@/lib/excel";

function normalizeRecordType(raw: string, hasCollegeHeader: boolean): "VENDOR" | "COLLEGE" {
  const v = raw.trim().toLowerCase();
  if (v === "vendor" || v === "staffing vendor" || v === "staffing agency" || v === "agency") return "VENDOR";
  if (v === "college" || v === "institute" || v === "university" || v === "placement") {
    return "COLLEGE";
  }
  return hasCollegeHeader ? "COLLEGE" : "VENDOR";
}

function normalizeVendorType(rawVendorType: string, recordType: "VENDOR" | "COLLEGE"): string {
  const v = rawVendorType.trim().toLowerCase();
  if (v.includes("college") || v.includes("university") || recordType === "COLLEGE") return "COLLEGE";
  if (v.includes("ngo") || v.includes("trust") || v.includes("foundation")) return "NGO";
  if (v.includes("freelanc") || v.includes("individual")) return "FREELANCER";
  if (v.includes("training") || v.includes("skill") || v.includes("institute")) return "TRAINING_INSTITUTE";
  if (v.includes("other")) return "OTHER";
  return "STAFFING_AGENCY";
}

function splitFirstAndRest(raw: string): [string, string] {
  const parts = (raw || "")
    .split(/[;,]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  return [parts[0] || "", parts.slice(1).join("; ")];
}

export async function POST(request: Request) {
  const auth = await requireApiUser(["MANAGER", "SUPER_ADMIN", "BUSINESS_HEAD", "RECRUITER"]);
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const isRecruiter = user.role === "RECRUITER";

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const mode = String(formData.get("mode") || "preview"); // preview | commit | error_workbook
    const duplicateStrategy = String(formData.get("duplicateStrategy") || "skip"); // skip | update
    const syncToVendorMaster = String(formData.get("syncToVendorMaster") || "true") === "true";

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "Please upload an Excel (.xlsx) workbook." },
        { status: 400 }
      );
    }

    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      return NextResponse.json(
        { error: "Only .xlsx Excel workbooks are supported." },
        { status: 400 }
      );
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const rawRows = await readWorksheetRows(buf);
    if (rawRows.length === 0) {
      return NextResponse.json(
        { error: "No data rows found in the uploaded Excel file." },
        { status: 400 }
      );
    }

    const parsedRows = rawRows.map(({ rowNumber, values }) => {
      const hasCollegeHeader = Boolean(values["college name"] || values["college type"]);
      const recordType = normalizeRecordType(values["record type"] || "", hasCollegeHeader);
      const vendorType = normalizeVendorType(
        values["vendor type"] || values["type"] || values["record type"] || "",
        recordType
      );

      const name = (
        values["college name"] ||
        values["vendor name"] ||
        values["name"] ||
        ""
      ).trim();
      const city = (values["district"] || values["city"] || "").trim();
      const state = (values["state"] || "").trim();
      const address = (values["address / location"] || values["address"] || "").trim();
      const contactPerson = (values["contact person"] || "").trim();
      const designation = (values["designation"] || "").trim();

      const contactNumberRaw = values["contact number"] || values["primary phone"] || "";
      const [primaryPhone, extraPhones] = splitFirstAndRest(contactNumberRaw);
      const alternatePhone = (values["alternate phone"] || extraPhones || "").trim();

      const placementEmail = (values["placement cell mail id"] || "").trim();
      const emailIdRaw = values["email id"] || values["email"] || "";
      const [firstEmail, extraEmails] = splitFirstAndRest(placementEmail || emailIdRaw);
      const secondaryEmail = placementEmail && emailIdRaw && placementEmail !== emailIdRaw ? emailIdRaw : extraEmails;

      const website = (values["website"] || "").trim();
      const category = (
        values["college type"] ||
        values["category / specialization"] ||
        values["category"] ||
        ""
      ).trim();
      const courses = (values["courses / disciplines"] || "").trim();
      const serviceLocations = (values["service locations"] || "").trim();
      const distanceKm = (values["distance (km)"] || "").trim();
      const baseNotes = (values["notes"] || "").trim();
      const noteParts = [
        baseNotes,
        distanceKm ? `Distance: ${distanceKm} km` : "",
        secondaryEmail ? `Alt Email: ${secondaryEmail}` : "",
      ].filter(Boolean);
      const notes = noteParts.join(" | ");

      const statusRaw = (values["status"] || "Active").trim().toLowerCase();
      const isActive = statusRaw !== "inactive";

      const errors: string[] = [];
      if (name.startsWith("[EXAMPLE]")) {
        errors.push("Example row detected — remove [EXAMPLE] rows before importing.");
      }
      if (name.length < 2) {
        errors.push("College / Vendor Name is required (min 2 characters).");
      }
      if (city.length < 2) {
        errors.push("District / City is required.");
      }

      return {
        rowNumber,
        data: {
          recordType,
          vendorType,
          name,
          city,
          state,
          address,
          contactPerson,
          designation,
          primaryPhone,
          alternatePhone,
          email: firstEmail,
          website,
          category,
          courses,
          serviceLocations,
          notes,
          isActive,
        },
        valid: errors.length === 0,
        errors,
      };
    });

    // Check existing records for duplicate detection (Record Type + Name + City)
    const existing = await prisma.directoryEntry.findMany({
      where: { organizationId: user.organizationId },
      select: { id: true, recordType: true, name: true, city: true },
    });
    const existingMap = new Map(
      existing.map((e) => [
        `${e.recordType}|${e.name.trim().toLowerCase()}|${e.city.trim().toLowerCase()}`,
        e.id,
      ])
    );

    const previewRows = parsedRows.map((r) => {
      const key = `${r.data.recordType}|${r.data.name.trim().toLowerCase()}|${r.data.city
        .trim()
        .toLowerCase()}`;
      return {
        rowNumber: r.rowNumber,
        ...r.data,
        valid: r.valid,
        isDuplicate: r.valid && existingMap.has(key),
        errors: r.errors,
      };
    });

    const errorRows = previewRows
      .filter((r) => !r.valid)
      .map((r) => ({
        rowNumber: r.rowNumber,
        identifier: r.name || "(Blank Row)",
        errors: r.errors,
      }));

    if (mode === "error_workbook") {
      const errBuf = await generateErrorWorkbook("Directory Import Errors", errorRows);
      return new NextResponse(new Uint8Array(errBuf), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": 'attachment; filename="stanco-directory-import-errors.xlsx"',
        },
      });
    }

    if (mode === "preview") {
      return NextResponse.json({
        fileName: file.name,
        totalRows: previewRows.length,
        validCount: previewRows.filter((r) => r.valid).length,
        invalidCount: errorRows.length,
        duplicateCount: previewRows.filter((r) => r.valid && r.isDuplicate).length,
        rows: previewRows.slice(0, 150),
      });
    }

    // Commit valid rows safely (syncing all unified Vendor types into Vendor master)
    let importedCount = 0;
    let skippedCount = 0;
    const failedCount = errorRows.length;

    const existingVendors = await prisma.vendor.findMany({
      where: { organizationId: user.organizationId },
      select: { id: true, name: true },
    });
    const existingVendorMap = new Map(
      existingVendors.map((v) => [v.name.trim().toLowerCase(), v.id])
    );

    await prisma.$transaction(
      async (tx) => {
        for (const r of parsedRows) {
          if (!r.valid) continue;
          const { vendorType, ...dirData } = r.data;
          const key = `${dirData.recordType}|${dirData.name.trim().toLowerCase()}|${dirData.city
            .trim()
            .toLowerCase()}`;
          const existingId = existingMap.get(key);
          let dirChanged = false;

          if (existingId) {
            if (duplicateStrategy === "update") {
              await tx.directoryEntry.update({
                where: { id: existingId },
                data: { ...dirData, updatedById: user.id },
              });
              dirChanged = true;
            }
          } else {
            const created = await tx.directoryEntry.create({
              data: {
                organizationId: user.organizationId,
                ...dirData,
                createdById: user.id,
                updatedById: user.id,
              },
            });
            await tx.directoryActivityHistory.create({
              data: {
                organizationId: user.organizationId,
                directoryEntryId: created.id,
                action: "BULK_IMPORTED",
                actorId: user.id,
                remarks: `Imported from ${file.name} (Row ${r.rowNumber})`,
              },
            });
            existingMap.set(key, created.id);
            dirChanged = true;
          }

          let vendorChanged = false;
          if (syncToVendorMaster) {
            const vendorNameKey = dirData.name.trim().toLowerCase();
            const existingVendorId = existingVendorMap.get(vendorNameKey);
            const typeDetails: Record<string, string> = {};
            if (vendorType === "COLLEGE") {
              if (dirData.name) typeDetails.institutionName = dirData.name;
              if (dirData.category) typeDetails.affiliation = dirData.category;
              if (dirData.state) typeDetails.state = dirData.state;
              if (dirData.courses) typeDetails.courses = dirData.courses;
              if (dirData.contactPerson) typeDetails.placementOfficerName = dirData.contactPerson;
              if (dirData.primaryPhone) typeDetails.placementOfficerPhone = dirData.primaryPhone;
              if (dirData.email) typeDetails.placementOfficerEmail = dirData.email;
              if (dirData.website) typeDetails.website = dirData.website;
            } else if (dirData.category || dirData.state || dirData.serviceLocations) {
              if (dirData.state) typeDetails.state = dirData.state;
              if (dirData.category) typeDetails.specialization = dirData.category;
              if (dirData.serviceLocations) typeDetails.serviceLocations = dirData.serviceLocations;
            }
            if (dirData.notes) typeDetails.notes = dirData.notes;
            const hasTypeDetails = Object.keys(typeDetails).length > 0;
            const typeDetailsJson = hasTypeDetails ? JSON.stringify(typeDetails) : undefined;

            if (existingVendorId) {
              if (duplicateStrategy === "update" && !isRecruiter) {
                await tx.vendor.update({
                  where: { id: existingVendorId },
                  data: {
                    vendorType,
                    contactPerson: dirData.contactPerson || undefined,
                    phone: dirData.primaryPhone || undefined,
                    email: dirData.email || undefined,
                    city: dirData.city || undefined,
                    address: dirData.address || undefined,
                    ...(typeDetailsJson ? { typeDetailsJson } : {}),
                    status: dirData.isActive ? "ACTIVE" : "INACTIVE",
                  },
                });
                vendorChanged = true;
              }
            } else {
              const newVendor = await tx.vendor.create({
                data: {
                  organizationId: user.organizationId,
                  name: dirData.name,
                  vendorType,
                  ...(typeDetailsJson ? { typeDetailsJson } : {}),
                  contactPerson: dirData.contactPerson,
                  phone: dirData.primaryPhone,
                  email: dirData.email,
                  city: dirData.city,
                  address: dirData.address,
                  status: isRecruiter || !dirData.isActive ? "INACTIVE" : "ACTIVE",
                  approvalStatus: isRecruiter ? "SUBMITTED" : "APPROVED",
                  submittedById: user.id,
                  submittedAt: new Date(),
                  ...(isRecruiter ? {} : { reviewedById: user.id, reviewedAt: new Date() }),
                },
              });
              await tx.vendorApprovalHistory.create({
                data: {
                  organizationId: user.organizationId,
                  vendorId: newVendor.id,
                  action: isRecruiter ? "SUBMITTED" : "APPROVED",
                  actorId: user.id,
                  remarks: isRecruiter
                    ? `Bulk submitted by recruiter via ${file.name} — pending Manager approval.`
                    : `Bulk imported & approved via ${file.name}.`,
                },
              });
              existingVendorMap.set(vendorNameKey, newVendor.id);
              vendorChanged = true;
            }
          }

          if (dirChanged || vendorChanged) {
            importedCount += 1;
          } else {
            skippedCount += 1;
          }
        }
      },
      { timeout: 30000 }
    );

    const batch = await prisma.importBatch.create({
      data: {
        organizationId: user.organizationId,
        importType: "DIRECTORY",
        fileName: file.name,
        totalRows: parsedRows.length,
        importedCount,
        skippedCount,
        failedCount,
        errorsJson: JSON.stringify(errorRows.slice(0, 200)),
        uploadedById: user.id,
      },
    });

    await logAudit({
      organizationId: user.organizationId,
      actorId: user.id,
      action: "IMPORT_DIRECTORY_EXCEL",
      entityType: "ImportBatch",
      entityId: batch.id,
      changes: {
        fileName: file.name,
        duplicateStrategy,
        importedCount,
        skippedCount,
        failedCount,
      },
      ipAddress: request.headers.get("x-forwarded-for"),
    });

    return NextResponse.json({
      batchId: batch.id,
      totalRows: parsedRows.length,
      importedCount,
      skippedCount,
      failedCount,
      errors: errorRows,
    });
  } catch (err) {
    console.error("Directory Excel import error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to parse Excel workbook." },
      { status: 500 }
    );
  }
}
