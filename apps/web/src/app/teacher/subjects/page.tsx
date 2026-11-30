"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Users, ClipboardList } from "lucide-react";
import { PortalShell } from "@/components/portal-shell";
import { apiFetch } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface TeacherSubjectItem {
  id: string;
  academicYear: { id: string; name: string };
  class: { id: string; name: string };
  section: { id: string; name: string };
  subject: { id: string; name: string; code: string };
  studentCount: number;
  activeAssignments: number;
}

export default function TeacherSubjectsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["teacher", "subjects"],
    queryFn: () => apiFetch<{ items: TeacherSubjectItem[] }>("/teacher/subjects"),
  });

  return (
    <PortalShell allowedRole="TEACHER" title="My Subjects">
      {isLoading ? (
        <p className="text-sm text-slate-500">Loading assigned subjects...</p>
      ) : !data?.items.length ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-slate-500">
            You do not have any assigned subjects yet. Contact the Principal to
            assign your classes and subjects.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((item) => (
            <Card key={item.id} className="transition-colors hover:border-[#1e4356]/40">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-[#f7160e]" />
                      {item.subject.name}
                    </CardTitle>
                    <p className="mt-1 text-xs text-slate-500">
                      {item.class.name} • Section {item.section.name} ({item.academicYear.name})
                    </p>
                  </div>
                  <Badge variant="info">{item.subject.code}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between text-sm text-slate-600">
                  <span className="flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-slate-400" />
                    Students
                  </span>
                  <span className="font-semibold text-slate-900">
                    {item.studentCount}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm text-slate-600">
                  <span className="flex items-center gap-1.5">
                    <ClipboardList className="h-4 w-4 text-slate-400" />
                    Active Assignments
                  </span>
                  <span className="font-semibold text-slate-900">
                    {item.activeAssignments}
                  </span>
                </div>
                <Link
                  href="/teacher/assignments"
                  className="mt-2 block w-full rounded-lg border border-slate-200 py-2 text-center text-xs font-semibold text-[#1e4356] hover:bg-slate-50"
                >
                  Create / View Assignments
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </PortalShell>
  );
}
