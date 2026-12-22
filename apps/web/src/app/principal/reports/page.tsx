"use client";
import { Completion } from "@/components/completion";

import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { PortalShell } from "@/components/portal-shell";
import { API_BASE_URL, apiFetch } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface ReportsResponse {
  teacherWorkload: Array<{
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    _count: {
      teacherAssignments: number;
      assignments: number;
      evaluations: number;
    };
  }>;
  classStats: Array<{
    id: string;
    name: string;
    gradeNumber: number;
    _count: {
      enrollments: number;
      assignments: number;
    };
  }>;
}

export default function PrincipalReportsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["principal", "reports"],
    queryFn: () => apiFetch<ReportsResponse>("/principal/reports"),
  });

  return (
    <PortalShell allowedRole="PRINCIPAL" title="Academic Reports">
      <div className="space-y-6">
        <Completion report />
        <div className="flex justify-end">
          <a
            href={`${API_BASE_URL}/principal/reports/export`}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#142B4A] px-4 text-sm font-semibold text-white hover:bg-[#0e2038]"
          >
            <Download className="h-4 w-4" /> Export Assignments CSV
          </a>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Teacher Activity & Workload</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Teacher</th>
                    <th className="px-4 py-3">Classes</th>
                    <th className="px-4 py-3">Assignments</th>
                    <th className="px-4 py-3">Evaluations</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                        Loading...
                      </td>
                    </tr>
                  ) : (
                    data?.teacherWorkload.map((t) => (
                      <tr key={t.id}>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {t.firstName} {t.lastName}
                        </td>
                        <td className="px-4 py-3">{t._count.teacherAssignments}</td>
                        <td className="px-4 py-3">{t._count.assignments}</td>
                        <td className="px-4 py-3">{t._count.evaluations}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Class Enrollment & Assignments</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Class</th>
                    <th className="px-4 py-3">Enrolled Students</th>
                    <th className="px-4 py-3">Total Assignments</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-6 text-center text-slate-500">
                        Loading...
                      </td>
                    </tr>
                  ) : (
                    data?.classStats.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-3 font-medium text-slate-900">{c.name}</td>
                        <td className="px-4 py-3">{c._count.enrollments}</td>
                        <td className="px-4 py-3">{c._count.assignments}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      </div>
    </PortalShell>
  );
}
