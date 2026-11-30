"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PortalShell } from "@/components/portal-shell";
import { apiFetch } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface AssignmentRow {
  id: string;
  title: string;
  status: string;
  dueDate: string;
  teacher: { firstName: string; lastName: string };
  subject: { name: string };
  class: { name: string };
  section: { name: string };
  _count: { submissions: number };
}

export default function PrincipalAssignmentsPage() {
  const [status, setStatus] = useState("ALL");
  const [overdue, setOverdue] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["principal", "assignments", status, overdue],
    queryFn: () =>
      apiFetch<{ items: AssignmentRow[] }>(
        `/principal/assignments?status=${status}&overdue=${overdue}`
      ),
  });

  return (
    <PortalShell allowedRole="PRINCIPAL" title="Assignment Monitoring">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          {["ALL", "PUBLISHED", "DRAFT", "ARCHIVED"].map((s) => (
            <button
              key={s}
              onClick={() => setStatus(s)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                status === s
                  ? "bg-[#1e4356] text-white"
                  : "border border-slate-200 bg-white text-slate-700"
              }`}
            >
              {s}
            </button>
          ))}
          <label className="ml-auto flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={overdue}
              onChange={(e) => setOverdue(e.target.checked)}
            />
            Overdue Only
          </label>
        </div>

        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Class</th>
                    <th className="px-4 py-3">Teacher</th>
                    <th className="px-4 py-3">Due Date</th>
                    <th className="px-4 py-3">Submissions</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        Loading...
                      </td>
                    </tr>
                  ) : !data?.items.length ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        No assignments match this filter.
                      </td>
                    </tr>
                  ) : (
                    data.items.map((a) => (
                      <tr key={a.id}>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {a.title}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{a.subject.name}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {a.class.name} - {a.section.name}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {a.teacher.firstName} {a.teacher.lastName}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {formatDate(a.dueDate)}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-800">
                          {a._count.submissions}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              a.status === "PUBLISHED" ? "success" : "default"
                            }
                          >
                            {a.status}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </PortalShell>
  );
}
