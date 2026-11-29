"use client";

import { PortalShell } from "@/components/portal-shell";
import { Card, CardContent } from "@/components/ui/card";

export default function StudentDashboardPage() {
  return (
    <PortalShell allowedRole="STUDENT" title="Student Portal">
      <Card>
        <CardContent className="p-6">
          <h2 className="text-lg font-bold text-slate-900">Welcome to the Student Portal</h2>
          <p className="mt-1 text-sm text-slate-600">
            Your class assignments, homework upload tools, and teacher feedback will
            appear here.
          </p>
        </CardContent>
      </Card>
    </PortalShell>
  );
}
