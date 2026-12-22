"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, CheckCircle2, Clock, ArrowRight } from "lucide-react";
import { PortalShell } from "@/components/portal-shell";
import { apiFetch } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface StudentDashboardResponse {
  overdue: number;
  upcoming: { id: string; title: string; dueDate: string }[];
  profile: {
    admissionNumber: string;
    firstName: string;
    lastName: string;
  };
  enrollment: {
    academicYear: { name: string };
    class: { name: string };
    section: { name: string };
  } | null;
  stats: {
    assignedSubjects: number;
    pendingAssignments: number;
    completedAssignments: number;
  };
  recentAssignments: Array<{
    id: string;
    title: string;
    dueDate: string;
    maxMarks: number;
    subject: { name: string };
    teacher: { firstName: string; lastName: string };
    submissions: Array<{
      status: string;
      evaluation: { marksObtained: number | null } | null;
    }>;
  }>;
}

export default function StudentDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["student", "dashboard"],
    queryFn: () => apiFetch<StudentDashboardResponse>("/student/dashboard"),
  });

  return (
    <PortalShell allowedRole="STUDENT" title="Student Dashboard">
      {isLoading || !data ? (
        <p className="text-sm text-slate-500">Loading your dashboard...</p>
      ) : (
        <div className="space-y-5">
          {/* Student Header Card */}
          <Card className="border-l-4 border-l-[#142B4A]">
            <CardContent className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Hello, {data.profile.firstName} {data.profile.lastName}
                </h2>
                <p className="text-xs text-slate-500">
                  Admission No:{" "}
                  <span className="font-mono font-semibold text-slate-700">
                    {data.profile.admissionNumber}
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {data.enrollment ? (
                  <Badge variant="info">
                    {data.enrollment.class.name} • Section {data.enrollment.section.name} (
                    {data.enrollment.academicYear.name})
                  </Badge>
                ) : (
                  <Badge variant="warning">Class Not Assigned</Badge>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-2">
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-xs font-semibold text-slate-500">Subjects</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">
                    {data.stats.assignedSubjects}
                  </p>
                </div>
                <BookOpen className="hidden sm:block h-7 w-7 text-[#142B4A]" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-xs font-semibold text-slate-500">Pending Homework</p>
                  <p className="mt-1 text-2xl font-bold text-amber-600">
                    {data.stats.pendingAssignments}
                  </p>
                </div>
                <Clock className="hidden sm:block h-7 w-7 text-amber-500" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-xs font-semibold text-slate-500">Completed</p>
                  <p className="mt-1 text-2xl font-bold text-emerald-700">
                    {data.stats.completedAssignments}
                  </p>
                </div>
                <CheckCircle2 className="hidden sm:block h-7 w-7 text-emerald-600" />
              </CardContent>
            </Card>
          </div>

          <Card className="p-5">
            <h2 className="font-semibold">Upcoming deadlines · {data.overdue} overdue</h2>
            {!data.upcoming.length && (
              <p className="mt-2 text-sm text-slate-500">
                No upcoming deadlines. Check your assignments for feedback.
              </p>
            )}
            {data.upcoming.map((a) => (
              <Link
                className="mt-2 flex justify-between gap-2 border-t border-slate-100 pt-3 text-sm"
                key={a.id}
                href={"/student/assignments/" + a.id}
              >
                {a.title}
                <strong>
                  {formatDate(a.dueDate) === formatDate(new Date())
                    ? "Today"
                    : formatDate(a.dueDate)}
                </strong>
              </Link>
            ))}
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Recent Assignments</CardTitle>
              <Link
                href="/student/assignments"
                className="flex items-center gap-1 text-xs font-semibold text-[#142B4A] hover:underline"
              >
                View All <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {!data.recentAssignments.length ? (
                <p className="text-sm text-slate-500">
                  No assignments published for your class yet.
                </p>
              ) : (
                data.recentAssignments.map((a) => {
                  const sub = a.submissions[0];
                  const status = sub?.status ?? "PENDING";
                  return (
                    <Link
                      key={a.id}
                      href={`/student/assignments/${a.id}`}
                      className="flex flex-col justify-between gap-2 rounded-lg border border-slate-200 p-3.5 hover:bg-slate-50 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{a.title}</p>
                        <p className="text-xs text-slate-500">
                          {a.subject.name} • {a.teacher.firstName} {a.teacher.lastName} • Due{" "}
                          {formatDate(a.dueDate)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {sub?.evaluation?.marksObtained !== null &&
                          sub?.evaluation?.marksObtained !== undefined && (
                            <span className="text-xs font-bold text-emerald-700">
                              {sub.evaluation.marksObtained}/{a.maxMarks}
                            </span>
                          )}
                        <Badge
                          variant={
                            status === "EVALUATED"
                              ? "success"
                              : status === "PENDING"
                                ? "warning"
                                : status === "RESUBMISSION_REQUESTED" || status === "LATE"
                                  ? "danger"
                                  : "info"
                          }
                        >
                          {status.replace(/_/g, " ")}
                        </Badge>
                      </div>
                    </Link>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </PortalShell>
  );
}
