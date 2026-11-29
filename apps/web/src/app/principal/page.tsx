"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Users, UserCheck, School, BookOpen, ArrowRight } from "lucide-react";
import { PortalShell } from "@/components/portal-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/api";

export default function PrincipalDashboardPage() {
  const { data: studentsData } = useQuery({
    queryKey: ["principal", "students", "count"],
    queryFn: () => apiFetch<{ total: number }>("/principal/students?pageSize=1"),
  });

  const { data: teachersData } = useQuery({
    queryKey: ["principal", "teachers", "count"],
    queryFn: () => apiFetch<{ total: number }>("/principal/teachers?pageSize=1"),
  });

  const stats = [
    {
      label: "Total Students",
      value: studentsData?.total ?? "—",
      icon: Users,
      href: "/principal/students",
    },
    {
      label: "Total Teachers",
      value: teachersData?.total ?? "—",
      icon: UserCheck,
      href: "/principal/teachers",
    },
    {
      label: "Classes & Sections",
      value: "Phase 2",
      icon: School,
      href: "/principal/academics",
    },
    {
      label: "Subjects",
      value: "Phase 2",
      icon: BookOpen,
      href: "/principal/subjects",
    },
  ];

  return (
    <PortalShell allowedRole="PRINCIPAL" title="Principal Administration">
      <div className="space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold text-slate-900">
            Holy Crescent English School — Administration
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Manage students, teachers, academic years, classes, subjects, and
            school-wide assignment progress.
          </p>
        </div>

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
                    <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#1e4356]/10 text-[#1e4356]">
                      <Icon className="h-5 w-5" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions — People Management</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Link
                href="/principal/students"
                className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                <span>Add or Manage Students</span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>
              <Link
                href="/principal/teachers"
                className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                <span>Add or Manage Teachers</span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>School Identity</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-slate-600">
              <p>
                <span className="font-semibold text-slate-800">Institution:</span>{" "}
                Holy Crescent English School
              </p>
              <p>
                <span className="font-semibold text-slate-800">CBSE Affiliation:</span>{" "}
                831083
              </p>
              <p>
                <span className="font-semibold text-slate-800">Location:</span>{" "}
                Kempegowda Circle, Magadi Road, Ijoor, Ramanagara – 562159
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </PortalShell>
  );
}
