import React from "react";
import { requirePageUser } from "@/lib/auth";
import { autoFinalizeExpiredDraftReports } from "@/lib/auto-finalize-reports";
import { loadRecruiterWorkspaceData } from "@/lib/recruiter-workspace";
import { RecruiterWorkspaceClient } from "@/components/recruiter-workspace-client";
import { MySourcedCandidatesClient } from "@/components/my-sourced-candidates-client";

export default async function MySourcedCandidatesPage({
  searchParams,
}: {
  searchParams: Promise<{ stage?: string; preset?: string; start_date?: string; end_date?: string }>;
}) {
  const user = await requirePageUser(["RECRUITER", "MANAGER", "SUPER_ADMIN"]);
  const sp = await searchParams;

  if (user.role === "RECRUITER") {
    await autoFinalizeExpiredDraftReports(user.organizationId);
    const data = await loadRecruiterWorkspaceData(user, sp);
    if (data) {
      return (
        <RecruiterWorkspaceClient
          mode="pipeline"
          initialStage={sp.stage || "ALL"}
          initialHasPeriodFilter={Boolean(sp.preset || sp.start_date || sp.end_date)}
          {...data}
        />
      );
    }
  }

  return (
    <MySourcedCandidatesClient
      userRole={user.role}
      initialStage={sp.stage || "ALL"}
    />
  );
}
