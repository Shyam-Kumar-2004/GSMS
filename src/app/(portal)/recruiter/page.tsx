import React from "react";
import { requirePageUser } from "@/lib/auth";
import { autoFinalizeExpiredDraftReports } from "@/lib/auto-finalize-reports";
import { loadRecruiterWorkspaceData } from "@/lib/recruiter-workspace";
import { RecruiterWorkspaceClient } from "@/components/recruiter-workspace-client";

export default async function RecruiterPage({
  searchParams,
}: {
  searchParams?: Promise<{ start_date?: string; end_date?: string; preset?: string }>;
}) {
  const user = await requirePageUser(["RECRUITER"]);
  await autoFinalizeExpiredDraftReports(user.organizationId);
  const sp = (await searchParams) || {};
  const data = await loadRecruiterWorkspaceData(user, sp);

  if (!data) {
    return (
      <div className="rounded-2xl bg-card border border-border p-10 text-center">
        <h2 className="text-lg font-bold">Recruiter Profile Not Assigned</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Ask your Super Admin to assign a Reporting Manager to your account.
        </p>
      </div>
    );
  }

  return <RecruiterWorkspaceClient mode="overview" {...data} />;
}
