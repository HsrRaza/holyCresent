"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Users,
  UserCheck,
  School,
  BookOpen,
  ClipboardList,
  Clock,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import { PortalShell } from "@/components/portal-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";

interface PrincipalDashboardResponse {
  stats: {
    totalStudents: number;
    totalTeachers: number;
    totalClasses: number;
    totalSubjects: number;
    activeAssignments: number;
    pendingSubmissions: number;
    completedAssignments: number;
  };
  recentActivities: Array<{
    id: string;
    action: string;
    entityType: string;
    createdAt: string;
    actor: { displayName: string; email: string } | null;
  }>;
}

export default function PrincipalDashboardPage() {
  const { data } = useQuery({
    queryKey: ["principal", "dashboard"],
    queryFn: () =>
      apiFetch<PrincipalDashboardResponse>("/principal/dashboard"),
  });

  const stats = [
    {
      label: "Total Students",
      value: data?.stats.totalStudents ?? "—",
      icon: Users,
      href: "/principal/students",
    },
    {
      label: "Total Teachers",
      value: data?.stats.totalTeachers ?? "—",
      icon: UserCheck,
      href: "/principal/teachers",
    },
    {
      label: "Classes",
      value: data?.stats.totalClasses ?? "—",
      icon: School,
      href: "/principal/academics",
    },
    {
      label: "Subjects",
      value: data?.stats.totalSubjects ?? "—",
      icon: BookOpen,
      href: "/principal/subjects",
    },
    {
      label: "Active Assignments",
      value: data?.stats.activeAssignments ?? "—",
      icon: ClipboardList,
      href: "/principal/assignments",
    },
    {
      label: "Pending Review",
      value: data?.stats.pendingSubmissions ?? "—",
      icon: Clock,
      href: "/principal/assignments",
    },
    {
      label: "Evaluated Works",
      value: data?.stats.completedAssignments ?? "—",
      icon: CheckCircle2,
      href: "/principal/reports",
    },
  ];

  return (
    <PortalShell allowedRole="PRINCIPAL" title="Principal Administration">
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((s) => {
            const Icon = s.icon;
            return (
              <Link key={s.label} href={s.href}>
                <Card className="transition-colors hover:border-[#1e4356]/40">
                  <CardContent className="flex items-center justify-between p-5">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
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
              </Link>
            );
          })}
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Recent Academic & System Activity</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-slate-100">
              {!data?.recentActivities.length ? (
                <p className="py-4 text-sm text-slate-500">No recent activity.</p>
              ) : (
                data.recentActivities.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">
                        {act.action.replace(/_/g, " ")}
                      </p>
                      <p className="text-xs text-slate-500">
                        {act.actor?.displayName ?? "System"} • {act.entityType}
                      </p>
                    </div>
                    <span className="text-xs text-slate-400">
                      {formatDateTime(act.createdAt)}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Administration Shortcuts</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {[
                { label: "Manage Students & Enrollments", href: "/principal/students" },
                { label: "Manage Teachers", href: "/principal/teachers" },
                { label: "Classes, Sections & Academic Years", href: "/principal/academics" },
                { label: "Subjects & Teacher Allocations", href: "/principal/subjects" },
                { label: "Assignment Monitoring & Reports", href: "/principal/reports" },
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  <span>{link.label}</span>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </PortalShell>
  );
}
