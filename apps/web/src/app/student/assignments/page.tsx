"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Calendar, BookOpen, User } from "lucide-react";
import { PortalShell } from "@/components/portal-shell";
import { apiFetch } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface StudentAssignmentCard {
  id: string;
  title: string;
  publishedAt: string | null;
  dueDate: string;
  maxMarks: number;
  subject: { name: string; code: string };
  teacher: { firstName: string; lastName: string };
  submissions: Array<{
    status: string;
    evaluation: { marksObtained: number | null } | null;
  }>;
}

export default function StudentAssignmentsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["student", "assignments"],
    queryFn: () =>
      apiFetch<{ items: StudentAssignmentCard[] }>("/student/assignments"),
  });

  return (
    <PortalShell allowedRole="STUDENT" title="My Assignments">
      {isLoading ? (
        <p className="text-sm text-slate-500">Loading assignments...</p>
      ) : !data?.items.length ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-slate-500">
            No assignments have been published for your class yet.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((a) => {
            const sub = a.submissions[0];
            const status = sub?.status ?? "PENDING";
            return (
              <Link key={a.id} href={`/student/assignments/${a.id}`}>
                <Card className="h-full transition-colors hover:border-[#1e4356]/50">
                  <CardContent className="flex h-full flex-col justify-between p-5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <Badge variant="info">{a.subject.name}</Badge>
                        <Badge
                          variant={
                            status === "EVALUATED"
                              ? "success"
                              : status === "PENDING"
                                ? "warning"
                                : status === "LATE" ||
                                    status === "RESUBMISSION_REQUESTED"
                                  ? "danger"
                                  : "info"
                          }
                        >
                          {status.replace(/_/g, " ")}
                        </Badge>
                      </div>
                      <h3 className="mt-3 text-base font-bold text-slate-900">
                        {a.title}
                      </h3>
                      <div className="mt-2 space-y-1 text-xs text-slate-500">
                        <p className="flex items-center gap-1.5">
                          <User className="h-3.5 w-3.5" />
                          {a.teacher.firstName} {a.teacher.lastName}
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5" />
                          Due: {formatDate(a.dueDate)}
                        </p>
                        <p className="flex items-center gap-1.5">
                          <BookOpen className="h-3.5 w-3.5" />
                          Max Marks: {a.maxMarks}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold">
                      <span className="text-[#1e4356]">Open Assignment →</span>
                      {sub?.evaluation?.marksObtained !== null &&
                        sub?.evaluation?.marksObtained !== undefined && (
                          <span className="text-emerald-700">
                            Score: {sub.evaluation.marksObtained}/{a.maxMarks}
                          </span>
                        )}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </PortalShell>
  );
}
