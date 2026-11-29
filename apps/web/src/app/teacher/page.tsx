"use client";

import { PortalShell } from "@/components/portal-shell";
import { Card, CardContent } from "@/components/ui/card";

export default function TeacherDashboardPage() {
  return (
    <PortalShell allowedRole="TEACHER" title="Teacher Portal">
      <Card>
        <CardContent className="p-6">
          <h2 className="text-lg font-bold text-slate-900">Welcome to the Teacher Portal</h2>
          <p className="mt-1 text-sm text-slate-600">
            Your assigned subjects, assignment creation tools, and student submission
            reviews will appear here as academic allocations are configured.
          </p>
        </CardContent>
      </Card>
    </PortalShell>
  );
}
