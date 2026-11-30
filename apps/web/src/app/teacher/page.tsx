"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, ClipboardList, Clock, FileCheck, School } from "lucide-react";
import { PortalShell } from "@/components/portal-shell";
import { apiFetch } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface TeacherDashboardResponse {
  stats: {
    assignedClasses: number;
    assignedSubjects: number;
    totalAssignments: number;
    pendingEvaluations: number;
    totalSubmissions: number;
  };
  recentAssignments: Array<{
    id: string;
    title: string;
    status: string;
    dueDate: string;
    subject: { name: string; code: string };
    class: { name: string };
    section: { name: string };
    _count: { submissions: number };
  }>;
}

export default function TeacherDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["teacher", "dashboard"],
    queryFn: () => apiFetch<TeacherDashboardResponse>("/teacher/dashboard"),
  });

  const stats = [
    {
      label: "Assigned Classes",
      value: data?.stats.assignedClasses ?? "—",
      icon: School,
    },
    {
      label: "Assigned Subjects",
      value: data?.stats.assignedSubjects ?? "—",
      icon: BookOpen,
    },
    {
      label: "Total Assignments",
      value: data?.stats.totalAssignments ?? "—",
      icon: ClipboardList,
    },
    {
      label: "Pending Evaluations",
      value: data?.stats.pendingEvaluations ?? "—",
      icon: Clock,
    },
    {
      label: "Student Submissions",
      value: data?.stats.totalSubmissions ?? "—",
      icon: FileCheck,
    },
  ];

  return (
    <PortalShell allowedRole="TEACHER" title="Teacher Dashboard">
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {stats.map((s) => {
            const Icon = s.icon;
            return (
              <Card key={s.label}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500">
                      {s.label}
                    </p>
                    <p className="mt-1 text-2xl font-bold text-slate-900">
                      {s.value}
                    </p>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1e4356]/10 text-[#1e4356]">
                    <Icon className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Assignments</CardTitle>
            <Link
              href="/teacher/assignments"
              className="text-xs font-semibold text-[#1e4356] hover:underline"
            >
              Manage All →
            </Link>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-sm text-slate-500">Loading...</p>
            ) : !data?.recentAssignments.length ? (
              <p className="text-sm text-slate-500">
                No assignments created yet. Visit Assignments to create your first one.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.recentAssignments.map((a) => (
                  <Link
                    key={a.id}
                    href={`/teacher/assignments/${a.id}`}
                    className="flex items-center justify-between py-3 hover:bg-slate-50/70"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {a.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {a.subject.name} • {a.class.name} - {a.section.name} • Due{" "}
                        {formatDate(a.dueDate)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-slate-500">
                        {a._count.submissions} submissions
                      </span>
                      <Badge
                        variant={
                          a.status === "PUBLISHED"
                            ? "success"
                            : a.status === "DRAFT"
                              ? "warning"
                              : "default"
                        }
                      >
                        {a.status}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PortalShell>
  );
}
